import { useIntl } from "react-intl";
import { Page } from "@/client/components/Page";
import { AuditHistorySection } from "@/client/features/audit/launch/AuditHistorySection";
import { LargeCrawlConfirmModal } from "@/client/features/audit/launch/LargeCrawlConfirmModal";
import { LaunchFormCard } from "@/client/features/audit/launch/LaunchFormCard";
import { useLaunchController } from "@/client/features/audit/launch/useLaunchController";

export function LaunchView({
  projectId,
  onAuditStarted,
}: {
  projectId: string;
  onAuditStarted: (auditId: string) => void;
}) {
  const intl = useIntl();
  const controller = useLaunchController({ projectId, onAuditStarted });

  return (
    <Page
      title={intl.formatMessage({ id: "audit.chrome.heading" })}
      description={intl.formatMessage({ id: "audit.chrome.subtitle" })}
    >
      <LaunchFormCard
        launchForm={controller.launchForm}
        commitMaxPagesInput={controller.commitMaxPagesInput}
        access={controller.accessQuery.data}
        verificationGate={controller.verificationGate}
        onUseVerificationLimit={controller.applyVerificationPageLimit}
      />

      <AuditHistorySection
        projectId={projectId}
        history={controller.historyQuery.data ?? []}
        isLoading={controller.historyQuery.isLoading}
        onDelete={controller.deleteAudit}
        canDelete={controller.accessQuery.data?.canLaunch ?? true}
      />

      <LargeCrawlConfirmModal
        launch={controller.pendingLaunch}
        isStarting={controller.isStarting}
        onConfirm={() => void controller.confirmPendingLaunch()}
        onCancel={controller.cancelPendingLaunch}
      />
    </Page>
  );
}
