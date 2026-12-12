import { cookies } from "next/headers";
import { accessCookieName, API_BASE_URL } from "@/lib/api";

const VARIANTS = new Set(["thumbnail", "grid-small", "grid", "display", "download"]);

// Proxies photo bytes from the API. The private-collection access cookie is scoped to
// /collections/{slug}, so the browser sends it here, but not to the API's own URL.
// "download" is the full-size copy, only for collections that allow downloads; the API checks that.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> },
) {
  const { slug, photoId, variant } = await params;
  if (!VARIANTS.has(variant)) return new Response("Not found", { status: 404 });

  const token = (await cookies()).get(accessCookieName(slug))?.value;
  const apiResponse = await fetch(
    `${API_BASE_URL}/api/v1/collections/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/${variant}`,
    { cache: "no-store", headers: token ? { Cookie: `${accessCookieName(slug)}=${token}` } : {} },
  );
  if (!apiResponse.ok) return new Response(null, { status: apiResponse.status });

  const headers = new Headers({
    "Content-Type": apiResponse.headers.get("content-type") ?? "image/jpeg",
    "Cache-Control": "private, no-store",
  });
  const disposition = apiResponse.headers.get("content-disposition");
  if (variant === "download") headers.set("Content-Disposition", disposition ?? `attachment; filename="photo.jpg"`);
  return new Response(apiResponse.body, { headers });
}
