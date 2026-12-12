import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE_NAME } from "@/lib/site";

// The About page's text. Each string is a paragraph. Placeholder until the real text is written.
const PARAGRAPHS = [
  "This is my personal photography site: a place for the pictures I take and want to keep.",
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
  "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
];

export const metadata: Metadata = {
  title: `About / ${SITE_NAME}`,
  description: PARAGRAPHS[0],
};

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main className="page pt-12 pb-24 sm:pt-24 sm:pb-[140px]">
        <p className="eyebrow mb-3">About</p>
        <h1 className="display text-[34px] leading-[1.1] sm:text-hero sm:leading-[1.05]">{SITE_NAME}</h1>
        <div className="mt-6 flex max-w-[600px] flex-col gap-4 text-body leading-[1.6] text-muted sm:mt-8 sm:text-lede">
          {PARAGRAPHS.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
