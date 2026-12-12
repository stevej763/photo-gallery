"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { accessCookieName, API_BASE_URL } from "@/lib/api";

export async function verifyCollectionPin(slug: string, formData: FormData) {
  const page = `/collections/${slug}`;
  // The API rate-limits PIN attempts per client IP; without this every attempt would come from this server.
  // The last X-Forwarded-For entry is the one the reverse proxy added; earlier ones are whatever the client sent.
  const headerList = await headers();
  const clientIp = headerList.get("x-forwarded-for")?.split(",").map((entry) => entry.trim()).filter(Boolean).at(-1)
    || headerList.get("x-real-ip") || "";
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/collections/${encodeURIComponent(slug)}/access`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(clientIp ? { "X-Forwarded-For": clientIp } : {}) },
      body: JSON.stringify({ pin: String(formData.get("pin") ?? "") }),
    });
  } catch {
    // The API is unreachable. Only the fetch is in the try: redirect() works by throwing.
    redirect(`${page}?error=unavailable`);
  }
  if (response.status >= 500) redirect(`${page}?error=unavailable`);
  if (response.status === 429) redirect(`${page}?error=rate-limited`);
  if (!response.ok) redirect(`${page}?error=invalid-pin`);
  const { token } = await response.json() as { token: string };
  // The same name the collection page and the image route read (accessCookieName), scoped to this collection.
  (await cookies()).set(accessCookieName(slug), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: page,
    maxAge: 60 * 60 * 12,
  });
  redirect(page);
}
