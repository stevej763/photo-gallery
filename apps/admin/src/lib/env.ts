/** Secrets the admin refuses to run without (checked at startup in instrumentation.ts). No defaults. */
export const REQUIRED_SETTINGS = ["ADMIN_USERNAME", "ADMIN_PASSWORD", "ADMIN_SESSION_SECRET"] as const;

type RequiredSetting = (typeof REQUIRED_SETTINGS)[number];

export function missingSettings(env: Record<string, string | undefined> = process.env): RequiredSetting[] {
  return REQUIRED_SETTINGS.filter((name) => !env[name]?.trim());
}

export function missingSettingsMessage(missing: readonly string[]) {
  return `Cannot start: required settings are not set: ${missing.join(", ")}. Set them in .env (see .env.example) and start again.`;
}

/** A required setting's value. The startup check guarantees it is set, so throwing here means it was skipped. */
export function requiredSetting(name: RequiredSetting): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(missingSettingsMessage([name]));
  return value;
}
