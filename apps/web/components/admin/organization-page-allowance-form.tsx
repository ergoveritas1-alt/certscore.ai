"use client";

import { useActionState } from "react";
import { MAX_PAGE_ALLOWANCE } from "../../lib/admin/page-allowance";
import type { PageAllowanceSaveState } from "../../server/admin/update-organization-page-allowance";

type OrganizationPageAllowanceFormProps = {
  action: (state: PageAllowanceSaveState, formData: FormData) => Promise<PageAllowanceSaveState>;
  allowance: number;
  hasOverride: boolean;
  workspaceName: string;
};

export function OrganizationPageAllowanceForm({ action, allowance, hasOverride, workspaceName }: OrganizationPageAllowanceFormProps) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-1" key={`${allowance}-${hasOverride}`}>
      <fieldset className="flex items-center gap-1.5" disabled={pending}>
        <input
          aria-label={`Pages per month for ${workspaceName}`}
          className="w-28 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm tabular-nums text-slate-900 disabled:opacity-60"
          defaultValue={allowance}
          max={MAX_PAGE_ALLOWANCE}
          min={0}
          name="allowance"
          required
          step={1}
          type="number"
        />
        <button className="app-raised-button app-raised-button-dark rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60" name="intent" type="submit" value="save">
          {pending ? "Saving…" : "Save"}
        </button>
      </fieldset>
      <div className="text-xs text-slate-500">
        {hasOverride ? (
          <button className="text-sky-700 underline underline-offset-2 disabled:opacity-60" disabled={pending} formNoValidate name="intent" type="submit" value="reset">
            Reset to plan default
          </button>
        ) : "Plan default"}
      </div>
      {!pending && state && ("error" in state ? (
        <p className="max-w-44 text-xs text-red-700" role="alert">{state.error}</p>
      ) : (
        <p className="text-xs text-emerald-700" role="status">{state.message}</p>
      ))}
    </form>
  );
}
