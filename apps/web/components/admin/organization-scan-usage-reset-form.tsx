"use client";

import { useActionState } from "react";
import type { ScanUsageResetSaveState } from "../../server/admin/update-organization-scan-usage-reset";

type ScanUsageResetFormProps = {
  action: (state: ScanUsageResetSaveState, formData: FormData) => Promise<ScanUsageResetSaveState>;
  resetDate: string;
  resetDay: number;
  custom: boolean;
  workspaceName: string;
};

export function OrganizationScanUsageResetForm({ action, resetDate, resetDay, custom, workspaceName }: ScanUsageResetFormProps) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-1" key={`${resetDate}-${resetDay}`}>
      <fieldset className="flex items-center gap-1.5" disabled={pending}>
        <input
          aria-label={`Monthly reset date for ${workspaceName} (UTC)`}
          className="w-36 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm tabular-nums text-slate-900 disabled:opacity-60"
          defaultValue={resetDate}
          name="resetDate"
          required
          type="date"
        />
        <button className="app-raised-button app-raised-button-dark rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60" name="intent" type="submit" value="save">
          {pending ? "Saving…" : "Save"}
        </button>
      </fieldset>
      <div className="space-y-1 text-xs text-slate-500">
        <p>{resetDay === 1 ? "First of each month" : `Day ${resetDay} each month`}</p>
        {custom && (
          <button className="text-sky-700 underline underline-offset-2 disabled:opacity-60" disabled={pending} formNoValidate name="intent" type="submit" value="default">
            Reset to first of month
          </button>
        )}
      </div>
      {!pending && state && ("error" in state ? (
        <p className="max-w-44 text-xs text-red-700" role="alert">{state.error}</p>
      ) : (
        <p className="text-xs text-emerald-700" role="status">{state.message}</p>
      ))}
    </form>
  );
}
