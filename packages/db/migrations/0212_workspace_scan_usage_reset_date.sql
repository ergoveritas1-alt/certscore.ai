alter table public.organizations
  add column scan_usage_reset_anchor date,
  add column scan_usage_transition_start date,
  add constraint organizations_scan_usage_reset_dates_check check (
    (scan_usage_reset_anchor is null and scan_usage_transition_start is null)
    or (
      scan_usage_reset_anchor is not null and scan_usage_transition_start is not null
      and scan_usage_reset_anchor > scan_usage_transition_start
    )
  );
