import { adminHeaders, apiUrl } from "@/lib/api";
import { unauthorizedUnlessAdmin } from "@/lib/session";

const VARIANTS = new Set(["thumbnail", "grid-small", "display"]);

/**
 * Photo bytes for the admin UI, from the API's admin endpoint (works for every collection, private ones too).
 * The browser may keep an image privately for 15 minutes, then revalidates with If-None-Match (304 from the API).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const unauthorized = await unauthorizedUnlessAdmin();
  if (unauthorized) return unauthorized;

  const { id, variant } = await params;
  if (!VARIANTS.has(variant)) return new Response("Not found", { status: 404 });
  const apiHeaders: Record<string, string> = adminHeaders();
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch) apiHeaders["If-None-Match"] = ifNoneMatch;
  const apiResponse = await fetch(apiUrl(`/api/v1/admin/photos/${encodeURIComponent(id)}/${variant}`), {
    cache: "no-store",
    headers: apiHeaders,
  });
  if (!apiResponse.ok && apiResponse.status !== 304) return new Response("Not found", { status: 404 });

  // Always private here, whatever the API says: these responses need the admin session.
  const headers = new Headers({ "Cache-Control": "private, max-age=900" });
  const etag = apiResponse.headers.get("etag");
  if (etag) headers.set("ETag", etag);
  if (apiResponse.status === 304) return new Response(null, { status: 304, headers });
  headers.set("Content-Type", apiResponse.headers.get("content-type") ?? "image/jpeg");
  return new Response(apiResponse.body, { headers });
}
