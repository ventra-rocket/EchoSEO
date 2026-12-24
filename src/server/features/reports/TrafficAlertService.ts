import type { AuditTarget } from "@/server/features/audit/repositories/AuditTargetRepository";
import {
  GscNotConnectedError,
  isExpectedGrantFailure,
} from "@/server/features/gsc/services/GscService";
import {
  ReportSendRepository,
  type ReportSubscription,
} from "@/server/features/reports/ReportSubscriptionRepository";
import { buildTrafficAlertEmail } from "@/server/features/reports/traffic-alert-email";
import {
  loadDeliveryContext,
  type ReportDeliveryOutcome,
} from "@/server/features/reports/WeeklyReportService";
import { SearchDropsService } from "@/server/features/search-improvement/SearchDropsService";
import { EmailSendError } from "@/server/email/email-send-error";
import { buildUnsubscribeUrl } from "@/shared/reports";

/** One fall stays visible in the daily check for about a week; mail it once. */
const TRAFFIC_ALERT_THROTTLE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Mails the owner when last week's search clicks fell clearly below usual. A
 * failed or missing Search Console read never alerts: no data is not a drop.
 */
export async function deliverTrafficAlert(input: {
  subscription: ReportSubscription;
  target: AuditTarget;
  now: Date;
}): Promise<ReportDeliveryOutcome> {
  const { subscription, target, now } = input;
  const { projectId } = subscription;
  try {
    const recentAlerts = await ReportSendRepository.countSentSince(
      subscription.id,
      "traffic",
      new Date(now.getTime() - TRAFFIC_ALERT_THROTTLE_MS).toISOString(),
    );
    if (recentAlerts > 0) return "skipped";

    const drop = await SearchDropsService.checkTraffic(projectId, now);
    if (!drop) return "skipped";
    const [causes, context] = await Promise.all([
      SearchDropsService.explainTrafficDrop(projectId, drop),
      loadDeliveryContext(),
    ]);
    if (!context) return "deferred";

    const claim = await ReportSendRepository.tryClaim({
      subscriptionId: subscription.id,
      kind: "traffic",
      periodKey: drop.endDate,
    });
    if (!claim) return "skipped";
    try {
      await context.sender.send(
        buildTrafficAlertEmail({
          to: subscription.recipientEmail,
          subscriptionId: subscription.id,
          locale: subscription.locale,
          siteLabel: new URL(target.origin).host,
          drop,
          ...causes,
          reportUrl: `${context.origin}/p/${projectId}/search-performance?tab=drops`,
          unsubscribeUrl: buildUnsubscribeUrl(
            context.origin,
            subscription.unsubscribeToken,
          ),
        }),
      );
    } catch (error) {
      await ReportSendRepository.release(claim.id);
      throw error;
    }
    await ReportSendRepository.markSent(claim.id, new Date().toISOString());
    return "sent";
  } catch (error) {
    // The weekly report already tells the owner to reconnect.
    if (
      error instanceof GscNotConnectedError ||
      isExpectedGrantFailure(error)
    ) {
      return "skipped";
    }
    console.error(
      `[traffic-alert] check failed for target ${target.id}`,
      error,
    );
    return error instanceof EmailSendError && error.deploymentWide
      ? "blocked"
      : "deferred";
  }
}
