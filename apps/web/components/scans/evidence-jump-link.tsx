"use client";

import React, { createContext, useContext, useEffect, type ReactNode } from "react";
import { REPORT_EVIDENCE_LINK_TARGETS, REPORT_SECTION_LINK_TARGETS } from "@certscore/api-contracts";
import { isGdprTransparencyReportRowId } from "../../lib/scans/gdpr-transparency-report-contract";
import { HISTORICAL_POLICY_SOURCE_ANCHOR, MIXED_COLLECTION_EVIDENCE_ANCHOR } from "../../lib/scans/report-evidence-navigation";

const DetailedEvidenceAvailable = createContext(true);

export function DiscoveredPageEvidenceScope({ children }: { children: ReactNode }) {
  return <DetailedEvidenceAvailable.Provider value={false}>{children}</DetailedEvidenceAvailable.Provider>;
}

export function useHasDetailedEvidence() {
  return useContext(DetailedEvidenceAvailable);
}

export function reportEvidenceIdFromHash(hash: string) {
  let id: string;
  try { id = decodeURIComponent(hash.replace(/^#/, "")); } catch { return null; }
  if (id === "post-reject-action-evidence" || id === "gdpr-eprivacy-policy-assessment" || id === "cmp-criterion-banner" || id === "individual-selection") return id;
  if (id === HISTORICAL_POLICY_SOURCE_ANCHOR || id === MIXED_COLLECTION_EVIDENCE_ANCHOR) return id;
  const rowPrefix = "evidence-row-";
  if (id.startsWith(rowPrefix) && (isGdprTransparencyReportRowId(id.slice(rowPrefix.length)) ||
      id === "evidence-row-privacy-notice-surface")) return id;
  return REPORT_EVIDENCE_LINK_TARGETS.some(target => target.anchor === id)
    || (REPORT_SECTION_LINK_TARGETS as readonly string[]).includes(id) ? id : null;
}

function openEvidenceDisclosure(element: HTMLElement | null) {
  if (element?.tagName === "DETAILS" && !element.hasAttribute("data-evidence-no-auto-open")) {
    element.setAttribute("open", "");
  }
}

export function focusReportEvidence(targetId: string, fallback = false) {
  const anchor = document.getElementById(targetId) ?? (fallback ? document.getElementById("evidence") : null);
  const target = (anchor?.dataset.sharedEvidenceTarget ? document.getElementById(anchor.dataset.sharedEvidenceTarget) : null) ?? anchor;
  if (!target) return false;
  for (let element: HTMLElement | null = target; element; element = element.parentElement) {
    openEvidenceDisclosure(element);
  }
  document.querySelectorAll("[data-evidence-target]").forEach(element => element.removeAttribute("data-evidence-target"));
  target.setAttribute("data-evidence-target", "");
  // Incoming shared aliases remain stable on reload and when the report URL is copied.
  if (fallback && target.id) window.history.replaceState(window.history.state, "", `#${encodeURIComponent(target.id)}`);
  // The findings anchor points to the carousel. Its cards have independent disclosures.
  const focus = target.id === "report-top-issues" ? target : target.querySelector<HTMLElement>("summary") ?? target;
  openEvidenceDisclosure(focus.closest("details"));
  focus.setAttribute("tabindex", "-1");
  window.requestAnimationFrame(() => {
    focus.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: !fallback || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  return true;
}

/** Open collapsed evidence for incoming agent links as well as in-report clicks. */
export function ReportEvidenceHashNavigation() {
  useEffect(() => {
    const navigate = () => {
      const id = reportEvidenceIdFromHash(window.location.hash);
      if (id) focusReportEvidence(id);
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return null;
}

export function EvidenceJumpLink({ targetId, children, className, inline = false }: {
  targetId: string;
  children: ReactNode;
  className?: string;
  inline?: boolean;
}) {
  const hasDirectory = useHasDetailedEvidence();
  if (!hasDirectory && !["report-forms", "report-resource-inventory", "page-event-timeline"].includes(targetId)) {
    return inline ? <>{children}</> : null;
  }
  return <a href={`#${targetId}`} className={`report-evidence-link ${className ?? ""}`} onClick={event => {
    if (focusReportEvidence(targetId, true)) event.preventDefault();
  }}>{children}</a>;
}
