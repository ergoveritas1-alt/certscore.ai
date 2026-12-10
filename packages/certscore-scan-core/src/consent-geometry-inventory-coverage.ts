import { isOsanoNativeConsentButtonSelector } from "@website-signal-risk-scanner/shared";
import { verifyConsentControlInspection, type ConsentUiObservation } from "@certscore/contracts";
import type { ConsentControlGeometryArtifact } from "./consent-control-geometry";
import { sameDocumentCaptureBinding } from "./document-bound-capture";

export const STALE_CONSENT_GEOMETRY_BASIS = "geometry:checkpoint_precedes_latest_inventory";

/** Final coverage accounting only. Reusing an older artifact cannot complete a
 * later inventory. Keep its timestamp, positive controls and artifact references;
 * this function performs no capture, recovery, wait or observation reordering. */
export function reconcileConsentGeometryInventoryCoverage(input: {
  observation: ConsentUiObservation;
  geometry?: Pick<ConsentControlGeometryArtifact, "capturedAt" | "documentIdentity" | "pageUrl"> | null;
  scanStartedAtMs: number;
}): ConsentUiObservation {
  const { observation: o, geometry: g, scanStartedAtMs } = input;
  if (!g || !o.captureDiagnostics?.completedChannels.includes("geometry") ||
      !o.documentUrl || !sameDocumentCaptureBinding(
        { url: o.documentUrl, documentIdentity: o.documentIdentity },
        { url: g.pageUrl, documentIdentity: g.documentIdentity },
      )) return o;
  const capturedAtMs = Date.parse(g.capturedAt) - scanStartedAtMs;
  if (!Number.isFinite(capturedAtMs) || capturedAtMs < 0 ||
      !Number.isFinite(o.observedAtMs) || capturedAtMs >= o.observedAtMs) return o;
  return {
    ...o,
    inventoryOutcome: ["complete_empty", "complete_with_controls"].includes(o.inventoryOutcome ?? "")
      ? "partial" : o.inventoryOutcome,
    basis: [...new Set([...o.basis, STALE_CONSENT_GEOMETRY_BASIS])],
    captureDiagnostics: {
      ...o.captureDiagnostics,
      completedChannels: o.captureDiagnostics.completedChannels.filter(channel => channel !== "geometry"),
    },
  };
}

export function hasMatchingOsanoControlEvidence(
  o: ConsentUiObservation, g: ConsentControlGeometryArtifact, action: "accept_all" | "reject_all",
): boolean {
  if (o.captureStatus !== "observed" || g.cmp?.name !== "Osano" || !Array.isArray(g.cmp.matchedSignals) || !g.cmp.matchedSignals.some(signal =>
        signal.source === "host" && signal.value === "cmp.osano.com")) return false;
  const candidates = g.candidates.filter(candidate => candidate.actionType === action &&
    candidate.layer === "first_layer" && candidate.decisionStatus === "confirmed_visible");
  const controls = o.controls.filter(control => control.actionType === action && control.visible);
  const [candidate] = candidates;
  const [control] = controls;
  if (!candidate || !control || candidates.length !== 1 || controls.length !== 1) return false;
  return candidate.frameContext.frameKind === "main_frame" && candidate.frameContext.frameUrl === o.documentUrl &&
    isOsanoNativeConsentButtonSelector(action === "accept_all" ? "accept" : "reject", candidate.selectorHint) &&
    candidate.tagName === "button" &&
    (action === "accept_all" ? candidate.exactNativeAcceptSelectorVerified : candidate.exactNativeRejectSelectorVerified) === true &&
    candidate.consentContextConfirmed === true &&
    candidate.enabled && candidate.intersectsViewport && candidate.occlusion.center === true &&
    control.tagName === "button" &&
    control.label === (candidate.ariaLabel ?? candidate.label) &&
    (control.selectorHint === candidate.selectorHint ||
      // The canonical reconciler verifies generic DOM selectors against complete
      // geometry before either gate can issue action proof.
      (control.selectorHint === "button" && !control.domBinding && control.label === candidate.label));
}


// Positive control evidence only. A pair of independent observations can
// identify the choices while subresources keep the document interactive.
export function osanoPairControls(o: ConsentUiObservation, g: ConsentControlGeometryArtifact) {
  if (!sameDocumentCaptureBinding({url: o.documentUrl ?? "", documentIdentity: o.documentIdentity},
      {url: g.pageUrl, documentIdentity: g.documentIdentity}) || o.layerInspected !== "first_layer" ||
      !o.captureDiagnostics?.completedChannels.includes("dom_inventory") ||
      o.captureDiagnostics.failedChannels.length || o.captureDiagnostics.timedOutChannels.length ||
      o.inventoryDiagnostics?.blockingInaccessibleFrameCount || o.inventoryDiagnostics?.timingMarkers?.includes("rapid_inventory_truncated")) return;
  const inspection = verifyConsentControlInspection(g.controlInspection, g.candidates);
  if (!inspection || !inspection.captureCoverage.mainFrameAvailable || inspection.captureCoverage.inventoryTruncated) return;
  const controls: {selector: string; label: string}[] = [];
  for (const action of ["accept_all", "reject_all"] as const) {
    if (!hasMatchingOsanoControlEvidence(o, g, action)) return;
    const candidate = g.candidates.find(c => c.actionType === action && c.layer === "first_layer" && c.decisionStatus === "confirmed_visible")!;
    if (!candidate.selectorHint || !candidate.label || candidate.ariaLabel && candidate.ariaLabel !== candidate.label ||
        !inspection.candidates.some(row => row.candidateId === candidate.candidateId &&
          row.role === "decision" && row.unresolvedIntents.length === 0)) return;
    controls.push({ selector: candidate.selectorHint, label: candidate.label });
  }
  return controls;
}

export function verifiedInteractiveOsanoPair(o: ConsentUiObservation, g: ConsentControlGeometryArtifact, scanStart: number, now: number) {
  const pair = g.osanoInteractivePair;
  const coverage = g.controlInspection?.captureCoverage;
  const captured = Date.parse(g.capturedAt);
  const ended = Date.parse(g.captureTiming?.completedAt ?? "");
  if (!pair || pair.version !== "osano_interactive_pair.v1" || !Array.isArray(pair.controls) || pair.controls.length !== 2 ||
      o.documentReadyState !== "interactive" || !Number.isSafeInteger(o.observedAtMs) || o.observedAtMs < 0 ||
      pair.inventoryObservedAtMs !== o.observedAtMs || g.documentIdentity?.source !== "cdp_loader_id" ||
      pair.documentToken !== g.documentIdentity.token || !coverage || g.controlInspection?.structuralCoverage !== "limited" ||
      coverage.documentReadyState !== "interactive" || !coverage.documentAndFramesStable || coverage.frameCount < 1 ||
      coverage.frameCount > 12 || coverage.frameCount !== coverage.capturedFrameCount ||
      g.captureTiming?.mainFrameCompletedAt !== g.capturedAt || !(captured <= ended && ended <= now) ||
      !(Date.parse(pair.previousCapturedAt) < scanStart + o.observedAtMs && scanStart + o.observedAtMs <= captured)) return false;
  const fresh = osanoPairControls(o, g);
  return !!fresh && fresh.every((row, i) => row.selector === pair.controls[i]?.selector && row.label === pair.controls[i]?.label);
}
