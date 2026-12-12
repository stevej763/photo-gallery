"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

export async function verifyCollectionPin(slug: string, formData: FormData) {
  // The API rate-limits PIN attempts per client IP; without this every attempt would come from this server.
  const headerList = await headers();
  const clientIp = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "";
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/access`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(clientIp ? { "X-Forwarded-For": clientIp } : {}) },
    body: JSON.stringify({ pin: String(formData.get("pin") ?? "") }),
  });
  if (response.status === 429) redirect(`/collections/${slug}?error=rate-limited`);
  if (!response.ok) redirect(`/collections/${slug}?error=invalid-pin`);
  const { token } = await response.json() as { token: string };
  (await cookies()).set(`frame-collection-${slug}`, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/collections/${slug}`,
    maxAge: 60 * 60 * 12,
  });
  redirect(`/collections/${slug}`);
}
