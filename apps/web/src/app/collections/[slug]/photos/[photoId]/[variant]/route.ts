import { cookies } from "next/headers";
import { accessCookieName, API_BASE_URL } from "@/lib/api";

const VARIANTS = new Set(["thumbnail", "grid-small", "grid", "display", "download"]);

// Proxies photo bytes from the API. The private-collection access cookie is scoped to
// /collections/{slug}, so the browser sends it here, but not to the API's own URL.
// "download" is the full-size copy, only for collections that allow downloads; the API checks that.
// The other sizes keep the API's caching: the browser may reuse an image for 15 minutes, then
// revalidates with If-None-Match, which the API answers with 304 once it has checked access again.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> },
) {
  const { slug, photoId, variant } = await params;
  if (!VARIANTS.has(variant)) return new Response("Not found", { status: 404 });

  const token = (await cookies()).get(accessCookieName(slug))?.value;
  const apiHeaders: Record<string, string> = token ? { Cookie: `${accessCookieName(slug)}=${token}` } : {};
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && variant !== "download") apiHeaders["If-None-Match"] = ifNoneMatch;

  const apiResponse = await fetch(
    `${API_BASE_URL}/api/v1/collections/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/${variant}`,
    { cache: "no-store", headers: apiHeaders },
  );
  if (variant === "download") {
    if (!apiResponse.ok) return new Response(null, { status: apiResponse.status });
    return new Response(apiResponse.body, {
      headers: {
        "Content-Type": apiResponse.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, no-store",
        "Content-Disposition": apiResponse.headers.get("content-disposition") ?? `attachment; filename="photo.jpg"`,
      },
    });
  }
  if (!apiResponse.ok && apiResponse.status !== 304) return new Response(null, { status: apiResponse.status });

  const headers = new Headers({ "Cache-Control": apiResponse.headers.get("cache-control") ?? "private, no-store" });
  const etag = apiResponse.headers.get("etag");
  if (etag) headers.set("ETag", etag);
  // The API marks images from unlisted and private collections noindex.
  const robots = apiResponse.headers.get("x-robots-tag");
  if (robots) headers.set("X-Robots-Tag", robots);
  if (apiResponse.status === 304) return new Response(null, { status: 304, headers });
  headers.set("Content-Type", apiResponse.headers.get("content-type") ?? "image/jpeg");
  return new Response(apiResponse.body, { headers });
}
