import { adminHeaders, apiUrl } from "@/lib/api";
import { unauthorizedUnlessAdmin } from "@/lib/session";

const VARIANTS = new Set(["thumbnail", "grid-small", "display"]);

/** Photo bytes for the admin UI, from the API's admin endpoint (works for every collection, private ones too). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const unauthorized = await unauthorizedUnlessAdmin();
  if (unauthorized) return unauthorized;

  const { id, variant } = await params;
  if (!VARIANTS.has(variant)) return new Response("Not found", { status: 404 });
  const apiResponse = await fetch(apiUrl(`/api/v1/admin/photos/${encodeURIComponent(id)}/${variant}`), {
    cache: "no-store",
    headers: adminHeaders(),
  });
  if (!apiResponse.ok) return new Response("Not found", { status: 404 });
  return new Response(apiResponse.body, {
    headers: {
      "Content-Type": apiResponse.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "private, no-store",
    },
  });
}
