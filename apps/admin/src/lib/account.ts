// The admin account's password state, kept in memory for a short while: the session check runs on every
// request (image requests included), and asking the API each time would double the admin's API calls.
// This process makes every change itself and updates the copy, so the expiry only matters when the
// password is reset in the database by hand.

import { getAccount, type AdminAccount } from "@/lib/api";

const KEEP_MS = 30_000;

let cached: { account: Promise<AdminAccount>; until: number } | null = null;

export function currentAccount(): Promise<AdminAccount> {
  if (cached && cached.until > Date.now()) return cached.account;
  const account = getAccount();
  cached = { account, until: Date.now() + KEEP_MS };
  // A failed request is not kept: the next check asks again.
  account.catch(() => {
    if (cached?.account === account) cached = null;
  });
  return account;
}

export function rememberAccount(account: AdminAccount) {
  cached = { account: Promise.resolve(account), until: Date.now() + KEEP_MS };
}
