import type { FullSiteReportPreview } from "./full-site-report";

function quantity(count: number, label: string) {
  return `${count.toLocaleString("en-US")} ${label}${count === 1 ? "" : "s"}`;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function buildScanCompletionEmail(input: {
  summary: FullSiteReportPreview["summary"];
  priorities?: ReadonlyArray<Pick<NonNullable<FullSiteReportPreview["score"]>["priorityReview"][number], "title" | "status">>;
  domain: string;
  reportUrl: string;
}) {
  const { state, counts, totals } = input.summary;
  const visits = counts.completed + counts.partial;
  const subject = `Your CertScore.ai report for ${input.domain} is ready`;
  const summary: string[] = [];
  if (visits > 0) {
    const activity = [
      totals.services && quantity(totals.services, "distinct service"),
      totals.cookies && quantity(totals.cookies, "distinct cookie"),
      totals.requestEvents && quantity(totals.requestEvents, "network request"),
    ].filter((item): item is string => typeof item === "string");
    summary.push(activity.length
      ? `Across ${quantity(visits, "page visit")}, CertScore.ai recorded ${new Intl.ListFormat("en-US").format(activity)}.`
      : `The scan included ${quantity(visits, "page visit")}. The report shows the results for each visit.`);
    if (totals.requestEvents > 0 && !totals.services && !totals.cookies) {
      summary.push("No cookies or named services appeared in the scan inventory for those visits.");
    }
    if (totals.additionalServices) {
      summary.push(`Of the services observed, ${totals.additionalServices} appeared only on pages beyond the homepage during this scan.`);
    }
  } else {
    summary.push("The scan ended before it could record page activity.");
    if (state.stopReason?.startsWith("robots_") && state.robotsRestriction) summary.push(state.robotsRestriction);
  }

  const priorities = (input.priorities ?? []).slice(0, 2).map(item => `${item.title} (${item.status})`);
  const nextStep = priorities.length
    ? "Open the report to see the evidence behind each item and plan your team’s next steps."
    : visits > 0 ? "Open the report to see what was recorded on each page." : "Open the report to review the scan details.";
  const overview = summary.join(" ");
  const text = [
    subject, "", "Executive summary", overview, "",
    ...(priorities.length ? ["Where to focus", ...priorities.map(item => `• ${item}`), ""] : []),
    nextStep, "", "View site report", input.reportUrl, "", "CertScore.ai",
  ].join("\n");
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px 16px;background:#f5f8fa;color:#193047;font:16px/1.55 Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:24px;background:#fff;border:1px solid #d5dfe8;border-radius:10px">
<p style="margin:0 0 16px;color:#355a70;font-weight:bold">CertScore.ai</p>
<h1 style="margin:0 0 20px;font-size:24px;line-height:1.25">Site report for ${escapeHtml(input.domain)}</h1>
<h2 style="margin:0;font-size:17px">Executive summary</h2>
<p style="margin:4px 0 18px">${escapeHtml(overview)}</p>
${priorities.length ? `<h2 style="margin:0;font-size:17px">Where to focus</h2><ul style="margin:4px 0 18px;padding-left:22px">${priorities.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
<p style="margin:0 0 16px">${escapeHtml(nextStep)}</p>
<a href="${escapeHtml(input.reportUrl)}" style="display:inline-block;background:#254b68;color:#fff;padding:9px 16px;border-radius:6px;font-weight:bold;text-decoration:none">View site report</a>
</div></body></html>`;
  return { subject, text, html };
}
