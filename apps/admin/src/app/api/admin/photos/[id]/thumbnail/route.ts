import { isAuthenticated } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await params;
  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "admin";
  const apiResponse = await fetch(
    `${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/admin/photos/${id}/thumbnail`,
    { headers: { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` } },
  );
  if (!apiResponse.ok) return new Response("Not found", { status: 404 });
  return new Response(apiResponse.body, {
    headers: { "Content-Type": apiResponse.headers.get("content-type") ?? "image/jpeg" },
  });
}
