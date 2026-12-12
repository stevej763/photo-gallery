"use client";

import { useState } from "react";
import { Check, LinkIcon } from "./icons";

/** Copies a collection's share link. The confirmation is announced to screen readers. */
export function CopyLinkButton({ url, label = "Copy link", className = "btn btn-ghost text-sm text-muted" }: {
  url: string;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      // Clipboard access needs HTTPS (or localhost) and permission; show the link so it can be copied by hand.
      setState("failed");
      window.prompt("Copy this link:", url);
    }
    window.setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      {state === "copied" ? <Check /> : <LinkIcon />}
      <span aria-live="polite">{state === "copied" ? "Link copied" : label}</span>
    </button>
  );
}
