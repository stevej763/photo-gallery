import { cookies } from "next/headers";

const VARIANTS = new Set(["thumbnail", "display"]);

// Proxies photo bytes from the API. The private-collection access cookie is scoped to
// /collections/{slug}, so the browser sends it here, but not to the API's own URL.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; photoId: string; variant: string }> },
) {
  const { slug, photoId, variant } = await params;
  if (!VARIANTS.has(variant)) return new Response("Not found", { status: 404 });

  const cookieName = `frame-collection-${slug}`;
  const token = (await cookies()).get(cookieName)?.value;
  const apiResponse = await fetch(
    `${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/${variant}`,
    { cache: "no-store", headers: token ? { Cookie: `${cookieName}=${token}` } : {} },
  );
  if (!apiResponse.ok) return new Response(null, { status: apiResponse.status });

  return new Response(apiResponse.body, {
    headers: {
      "Content-Type": apiResponse.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "private, no-store",
    },
  });
}
