/**
 * Runs once when the server starts: refuse to serve with a missing secret rather than a guessable default.
 * The check lives in instrumentation-node.ts, imported only in the Node.js runtime (it calls process.exit).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
