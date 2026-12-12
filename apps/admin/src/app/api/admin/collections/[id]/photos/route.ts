import { adminHeaders, apiUrl } from "@/lib/api";
import { unauthorizedUnlessAdmin } from "@/lib/session";

/**
 * Uploads one photo. The editor sends each file here with XMLHttpRequest so it can show upload progress
 * (a server action can't). The multipart body is streamed straight through to the API without buffering.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await unauthorizedUnlessAdmin();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data") || !request.body) {
    return Response.json({ message: "Send the photo as multipart/form-data in a field named file." }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(apiUrl(`/api/v1/admin/collections/${encodeURIComponent(id)}/photos`), {
      method: "POST",
      headers: { ...adminHeaders(), "Content-Type": contentType },
      body: request.body,
      // Required by Node's fetch to send a streamed body.
      duplex: "half",
    } as RequestInit & { duplex: "half" });
  } catch {
    return Response.json({ message: "Photo storage could not be reached. Try again." }, { status: 502 });
  }
  const body = await apiResponse.text();
  return new Response(body, {
    status: apiResponse.status,
    headers: { "Content-Type": apiResponse.headers.get("content-type") ?? "application/json" },
  });
}
