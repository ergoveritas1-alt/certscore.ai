"use server";

import { normalizeScanFrom, type ServerScanFrom } from "@website-signal-risk-scanner/shared/scan-location";

import { loadOrganizationSettings } from "./repository";

export type DefaultScanFromSetting = ServerScanFrom;

function normalizeDefaultScanFrom(value: unknown): DefaultScanFromSetting {
  const normalized = normalizeScanFrom(value);
  return normalized === "default" ? "eu_ie" : normalized;
}

export async function getOrganizationSettings(organizationId: string): Promise<{
  defaultScanFrom: DefaultScanFromSetting;
  defaultScanFrequency: string | null;
  organizationId: string;
  showSignalSnapshotFingerprinting: boolean;
  showSignalSnapshotReviewLenses: boolean;
  showSignalSnapshotScanInterruption: boolean;
} | null> {
  const settings = await loadOrganizationSettings(organizationId);
  if (!settings) {
    return null;
  }

  return {
    organizationId: settings.organization_id,
    defaultScanFrom: normalizeDefaultScanFrom(settings.default_scan_from),
    defaultScanFrequency: settings.default_scan_frequency,
    showSignalSnapshotFingerprinting: settings.show_signal_snapshot_fingerprinting,
    showSignalSnapshotReviewLenses: settings.show_signal_snapshot_review_lenses,
    showSignalSnapshotScanInterruption: settings.show_signal_snapshot_scan_interruption
  };
}
