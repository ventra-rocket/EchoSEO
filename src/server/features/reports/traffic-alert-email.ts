import {
  emailButton,
  emailFooter,
  emailHeading,
  emailHtmlDocument,
  emailLink,
  emailMuted,
  emailParagraph,
  emailRawParagraph,
  emailSection,
  emailTable,
} from "@/server/email/html-layout";
import type { EmailMessage } from "@/server/email/sender";
import { COPY } from "@/server/features/reports/report-email-copy";
import {
  formatDelta,
  formatNumber,
  shortenUrl,
} from "@/server/features/reports/report-email-parts";
import type { TrafficDrop } from "@/server/features/search-improvement/trafficAlert";
import type { Locale } from "@/server/lib/seo-rules";
import type { DropCause, SearchDrop } from "@/shared/search-improvement";

const ROW_LIMIT = 5;

type TrafficCopy = {
  subject: (site: string, change: string) => string;
  title: string;
  lead: (values: {
    site: string;
    start: string;
    end: string;
    clicks: string;
    usual: string;
  }) => string;
  pages: string;
  queries: string;
  before: string;
  after: string;
  reason: string;
  causes: Record<DropCause, string>;
  noDetail: string;
  caveat: string;
  note: string;
  cta: string;
};

const TRAFFIC_COPY: Record<Locale, TrafficCopy> = {
  en: {
    subject: (site, change) => `${site}: Google clicks down (${change})`,
    title: "Search clicks dropped",
    lead: ({ site, start, end, clicks, usual }) =>
      `${site} got ${clicks} clicks from Google between ${start} and ${end}. A usual week in the month before had about ${usual}.`,
    pages: "Pages that lost the most clicks",
    queries: "Searches that lost the most clicks",
    before: "Week before",
    after: "This week",
    reason: "What changed",
    causes: {
      gone: "No longer shown",
      ranking: "Lower position",
      demand: "Shown less often",
      ctr: "Clicked less often",
    },
    noDetail:
      "No single page or search explains it: the loss is spread over many small ones.",
    caveat:
      "Holidays, seasons and Google updates also move clicks. The table shows where to look first, not a proven cause.",
    note: "You get at most one of these per site every two weeks.",
    cta: "See all drops",
  },
  vi: {
    subject: (site, change) => `${site}: lượt nhấp từ Google giảm (${change})`,
    title: "Lượt nhấp từ tìm kiếm giảm mạnh",
    lead: ({ site, start, end, clicks, usual }) =>
      `${site} có ${clicks} lượt nhấp từ Google trong khoảng ${start} đến ${end}. Một tuần bình thường của tháng trước đó có khoảng ${usual} lượt.`,
    pages: "Trang mất nhiều lượt nhấp nhất",
    queries: "Truy vấn mất nhiều lượt nhấp nhất",
    before: "Tuần trước đó",
    after: "Tuần này",
    reason: "Thay đổi",
    causes: {
      gone: "Không còn hiển thị",
      ranking: "Tụt vị trí",
      demand: "Hiển thị ít hơn",
      ctr: "Ít được nhấp hơn",
    },
    noDetail:
      "Không có trang hay truy vấn nào giải thích được riêng lẻ: phần mất đi rải trên nhiều mục nhỏ.",
    caveat:
      "Ngày lễ, mùa vụ và các đợt cập nhật của Google cũng làm lượt nhấp thay đổi. Bảng trên cho biết nên xem chỗ nào trước, chưa phải nguyên nhân đã được chứng minh.",
    note: "Mỗi site nhận tối đa một email như thế này trong hai tuần.",
    cta: "Xem mọi mục giảm",
  },
};

/** Pure: the mail sent when a site's weekly clicks fell below usual. */
export function buildTrafficAlertEmail(input: {
  to: string;
  subscriptionId: string;
  locale: Locale;
  siteLabel: string;
  drop: TrafficDrop;
  pages: SearchDrop[];
  queries: SearchDrop[];
  reportUrl: string;
  unsubscribeUrl: string;
}): EmailMessage {
  const { locale, drop } = input;
  const copy = TRAFFIC_COPY[locale];
  const shared = COPY[locale];
  const subject = copy.subject(
    input.siteLabel,
    formatDelta(drop.clicks, drop.usualClicks, locale),
  );
  const lead = copy.lead({
    site: input.siteLabel,
    start: drop.startDate,
    end: drop.endDate,
    clicks: formatNumber(drop.clicks, locale),
    usual: formatNumber(drop.usualClicks, locale),
  });
  const tables = [
    { title: copy.pages, rows: input.pages, linked: true },
    { title: copy.queries, rows: input.queries, linked: false },
  ].flatMap(({ title, rows, linked }) =>
    rows.length > 0 ? [{ title, rows: rows.slice(0, ROW_LIMIT), linked }] : [],
  );

  const html = emailHtmlDocument(
    subject,
    [
      emailHeading(copy.title, 1),
      emailParagraph(lead),
      ...tables.map(({ title, rows, linked }) =>
        emailSection(
          title,
          emailTable({
            headers: ["", copy.before, copy.after, copy.reason],
            rows: rows.map((row) => [
              linked
                ? { text: shortenUrl(row.key), href: row.key }
                : { text: row.key },
              { text: formatNumber(row.before.clicks, locale), align: "right" },
              { text: formatNumber(row.after.clicks, locale), align: "right" },
              { text: copy.causes[row.cause] },
            ]),
          }),
        ),
      ),
      ...(tables.length === 0 ? [emailParagraph(copy.noDetail)] : []),
      emailMuted(copy.caveat),
      emailButton(input.reportUrl, copy.cta),
      emailFooter(
        [
          emailMuted(copy.note),
          emailMuted(shared.footerWhy),
          emailRawParagraph(
            emailLink(input.unsubscribeUrl, shared.unsubscribe),
          ),
        ].join("\n"),
      ),
    ].join("\n"),
    locale,
  );

  const text = [
    subject,
    "",
    lead,
    "",
    ...tables.flatMap(({ title, rows }) => [
      title,
      ...rows.map(
        (row) =>
          `- ${row.key}: ${formatNumber(row.before.clicks, locale)} -> ${formatNumber(row.after.clicks, locale)} (${copy.causes[row.cause]})`,
      ),
      "",
    ]),
    ...(tables.length === 0 ? [copy.noDetail, ""] : []),
    copy.caveat,
    "",
    `${copy.cta}: ${input.reportUrl}`,
    "",
    copy.note,
    shared.footerWhy,
    `${shared.unsubscribe}: ${input.unsubscribeUrl}`,
  ].join("\n");

  return {
    to: input.to,
    subject,
    text,
    html,
    idempotencyKey: `report-traffic:${input.subscriptionId}:${drop.endDate}`,
    unsubscribeUrl: input.unsubscribeUrl,
  };
}
