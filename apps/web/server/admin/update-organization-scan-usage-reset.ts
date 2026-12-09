"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdminContext } from "./platform-admin";
import { updateAdminOrganizationScanUsageResetDate } from "./repository";

export type ScanUsageResetSaveState = { error: string } | { message: string } | null;

export async function updateOrganizationScanUsageResetFormAction(
  organizationId: string,
  _previous: ScanUsageResetSaveState,
  formData: FormData
): Promise<ScanUsageResetSaveState> {
  await requirePlatformAdminContext();
  if (!z.string().uuid().safeParse(organizationId).success) return { error: "Invalid workspace." };

  const intent = formData.get("intent");
  const date = formData.get("resetDate");
  if (intent !== "default" && (intent !== "save" || typeof date !== "string" || !date)) {
    return { error: "Choose a future reset date (UTC)." };
  }

  try {
    const result = await updateAdminOrganizationScanUsageResetDate(organizationId, intent === "default" ? null : String(date));
    if (result === "invalid_date") return { error: "Choose a future reset date (UTC)." };
    if (result === "unavailable") return { error: "This workspace’s reset date cannot be edited here." };
  } catch (error) {
    console.error("[admin] Could not update workspace scan usage reset date", { organizationId, error });
    return { error: "Could not save the reset date. Try again." };
  }

  revalidatePath("/app", "layout");
  return { message: intent === "default" ? "Calendar reset restored" : "Reset date saved" };
}
