import { missingSettings, missingSettingsMessage } from "@/lib/env";

/** Runs once when the server starts: refuse to serve with a missing secret rather than a guessable default. */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const missing = missingSettings();
  if (missing.length > 0) {
    console.error(missingSettingsMessage(missing));
    process.exit(1);
  }
}
