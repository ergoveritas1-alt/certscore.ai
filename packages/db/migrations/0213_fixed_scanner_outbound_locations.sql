alter table public.organization_settings
  drop constraint if exists organization_settings_default_scan_from_check,
  add constraint organization_settings_default_scan_from_check
    check (default_scan_from is null or default_scan_from in
      ('eu_de', 'eu_ie', 'california', 'gb_london', 'au_sydney', 'sg_singapore'));

alter table public.mcp_tool_invocation_events
  drop constraint if exists mcp_tool_invocation_events_scan_from_check,
  add constraint mcp_tool_invocation_events_scan_from_check
    check (scan_from is null or scan_from in
      ('eu_de', 'eu_ie', 'california', 'gb_london', 'au_sydney', 'sg_singapore'));
