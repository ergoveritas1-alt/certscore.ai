export type AdminUsersSortKey = "user" | "activity" | "lastActivity" | "lastLogin" | "lastScan" | "access" | "assign" | "plan" | "userPagesSinceReset" | "userPagesAllTime";
export type AdminUsersSortDirection = "asc" | "desc";

const ADMIN_USERS_SORT_EXPRESSIONS: Record<AdminUsersSortKey, string> = {
  access: "coalesce(selected_memberships.role, 'user')",
  activity: "greatest(latest_product_activity.occurred_at, request_activity.last_scan_requested_at, associated_activity.last_scan_at, connector_activity.last_connector_at)",
  assign: "organizations.name",
  lastActivity: "latest_product_activity.occurred_at",
  lastLogin: "login_activity.last_login_at",
  lastScan: "greatest(request_activity.last_scan_requested_at, associated_activity.last_scan_at)",
  plan: "organizations.plan",
  userPagesSinceReset: "user_pages_since_reset",
  userPagesAllTime: "user_pages_all_time",
  user: "selected_users.email"
};

export function isAdminUserPageCountSort(sortKey: AdminUsersSortKey) {
  return sortKey === "userPagesSinceReset" || sortKey === "userPagesAllTime";
}

const DESCENDING_SORT_KEYS = new Set<AdminUsersSortKey>([
  "activity", "lastActivity", "lastLogin", "lastScan", "userPagesSinceReset", "userPagesAllTime"
]);

export function defaultAdminUsersSortDirection(sortKey: AdminUsersSortKey): AdminUsersSortDirection {
  return DESCENDING_SORT_KEYS.has(sortKey) ? "desc" : "asc";
}

export function getAdminUsersOrderBy(sortKey: AdminUsersSortKey, direction: AdminUsersSortDirection) {
  return `${ADMIN_USERS_SORT_EXPRESSIONS[sortKey]} ${direction} nulls last, selected_users.email asc, selected_users.id asc`;
}

export function normalizeAdminUsersSortKey(value: string | null | undefined): AdminUsersSortKey {
  return value && Object.hasOwn(ADMIN_USERS_SORT_EXPRESSIONS, value)
    ? value as AdminUsersSortKey
    : "user";
}

export function normalizeAdminUsersSortDirection(value: string | null | undefined): AdminUsersSortDirection {
  return value === "asc" ? "asc" : "desc";
}
