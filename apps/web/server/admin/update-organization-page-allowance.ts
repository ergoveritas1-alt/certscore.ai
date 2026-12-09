"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_PAGE_ALLOWANCE, pageAllowanceChangeSchema } from "../../lib/admin/page-allowance";
import { requirePlatformAdminContext } from "./platform-admin";
import { updateAdminOrganizationPageAllowance } from "./repository";

export type PageAllowanceSaveState = { error: string } | { message: string } | null;

export async function updateOrganizationPageAllowanceFormAction(
  organizationId: string,
  _previous: PageAllowanceSaveState,
  formData: FormData
): Promise<PageAllowanceSaveState> {
  await requirePlatformAdminContext();
  if (!z.string().uuid().safeParse(organizationId).success) {
    return { error: "Invalid workspace." };
  }

  const change = pageAllowanceChangeSchema.safeParse({
    intent: formData.get("intent"),
    allowance: formData.get("allowance")
  });
  if (!change.success) {
    return { error: `Enter a whole number from 0 to ${MAX_PAGE_ALLOWANCE.toLocaleString("en-US")}.` };
  }

  try {
    const saved = await updateAdminOrganizationPageAllowance(organizationId, change.data);
    if (!saved) {
      return { error: "This workspace no longer has an editable allowance." };
    }
  } catch (error) {
    console.error("[admin] Could not update workspace page allowance", { organizationId, error });
    return { error: "Could not save the allowance. Try again." };
  }

  revalidatePath("/app", "layout");
  return { message: change.data === null ? "Plan default restored" : "Saved" };
}
