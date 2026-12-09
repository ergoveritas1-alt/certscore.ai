import "server-only";

import { headers } from "next/headers";
import type { AuthenticatedAppUser } from "../auth-flows/types";
import { normalizeEmail } from "../auth-flows/user";
import { isAllowedAuthEmail } from "../access-control";
import { findAppUserByEmailRecord, listBetterAuthAccountsByUserId } from "../users/repository";
import { getAuth } from "./auth";

type BetterAuthAccountRow = {
  provider_id: string;
};

function normalizeProvider(providerId: string) {
  return providerId === "credential" ? "password" : providerId;
}

function normalizeProviderList(rows: BetterAuthAccountRow[]) {
  const providers = rows
    .map((row) => row.provider_id?.trim().toLowerCase())
    .map((value) => (value ? normalizeProvider(value) : value))
    .filter((value): value is string => Boolean(value));

  return providers.length > 0 ? Array.from(new Set(providers)).sort().join(",") : "better-auth";
}

export async function getBetterAuthSessionUser(options: {
  disableCookieCache?: boolean;
  requireVerifiedEmail?: boolean;
} = {}): Promise<AuthenticatedAppUser | null> {
  const session = await getAuth().api.getSession({
    headers: await headers(),
    // Server rendering can read cookies but cannot forward refreshed cookies.
    query: { disableRefresh: true, ...(options.disableCookieCache ? { disableCookieCache: true } : {}) }
  });

  if (!session?.user || (options.requireVerifiedEmail && !session.user.emailVerified)) {
    return null;
  }

  if (!isAllowedAuthEmail(session.user.email)) {
    return null;
  }

  const [data, existingAppUser] = await Promise.all([
    listBetterAuthAccountsByUserId(session.user.id),
    findAppUserByEmailRecord(normalizeEmail(session.user.email))
  ]);

  return {
    authProvider: normalizeProviderList((data as BetterAuthAccountRow[] | null) ?? []),
    betterAuthUserId: session.user.id,
    email: session.user.email,
    fullName: session.user.name ?? null,
    id: existingAppUser?.id ?? session.user.id
  };
}
