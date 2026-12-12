import { missingSettings, missingSettingsMessage } from "@/lib/env";

// Node.js only (process.exit): loaded from instrumentation.ts when the server starts.
const missing = missingSettings();
if (missing.length > 0) {
  console.error(missingSettingsMessage(missing));
  process.exit(1);
}
