"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function verifyCollectionPin(slug: string, formData: FormData) {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/access`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin: String(formData.get("pin") ?? "") }),
  });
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