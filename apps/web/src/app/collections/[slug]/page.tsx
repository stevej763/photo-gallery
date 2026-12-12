import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CollectionGallery } from "@/components/CollectionGallery";
import { ArrowLeft } from "@/components/icons";
import { JustifiedGrid } from "@/components/JustifiedGrid";
import { NextCollection } from "@/components/NextCollection";
import { PinGate } from "@/components/PinGate";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { accessCookieName, getCollection, getPhotos, getPublicCollections, type Collection } from "@/lib/api";
import { linkPreview } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";

type Params = Promise<{ slug: string }>;

async function load(slug: string) {
  const token = (await cookies()).get(accessCookieName(slug))?.value;
  const collection = await getCollection(slug, token);
  if (!collection) notFound();
  return { collection, token };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const { collection } = await load(slug);
  const title = `${collection.title} / ${SITE_NAME}`;
  const path = `/collections/${slug}`;
  // Private collections: the title only, whoever asks (a link preview is fetched without the PIN cookie anyway).
  if (collection.locked || collection.visibility === "PRIVATE") {
    return { title, robots: { index: false, follow: false }, ...linkPreview({ title: collection.title, path }) };
  }
  const description = collection.description?.trim()
    || `${collection.photoCount} ${collection.photoCount === 1 ? "photo" : "photos"}`;
  return {
    title,
    description,
    // Unlisted collections are for the people they're shared with: keep them out of search.
    robots: collection.visibility === "PUBLIC" ? undefined : { index: false, follow: false },
    ...linkPreview({ title: collection.title, description, path, slug, cover: collection.cover }),
  };
}

/** The public collection after this one in the listing order, wrapping round. */
function nextCollection(collections: Collection[], slug: string) {
  const index = collections.findIndex((collection) => collection.slug === slug);
  if (index < 0 || collections.length < 2) return null;
  return collections[(index + 1) % collections.length];
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { collection, token } = await load(slug);

  if (collection.locked) {
    const { error } = await searchParams;
    return (
      <>
        <SiteHeader isolated />
        <PinGate slug={slug} title={collection.title} error={error} />
      </>
    );
  }

  // Private and unlisted collections are a separate part of the site: no links to the portfolio.
  const isolated = collection.visibility !== "PUBLIC";
  const [photos, publicCollections] = await Promise.all([
    getPhotos(slug, token),
    // The list only feeds the "Next collection" band: without it, the page still works.
    isolated ? Promise.resolve([]) : getPublicCollections().catch(() => []),
  ]);
  const next = isolated ? null : nextCollection(publicCollections, slug);

  return (
    <>
      <SiteHeader isolated={isolated} />
      <main>
        <section className="page pt-3 pb-5 sm:pt-14 sm:pb-10">
          {!isolated && (
            <Link href="/#collections" className="mb-1 inline-flex min-h-(--touch-min) items-center gap-2 text-small text-muted hover:text-accent sm:mb-6">
              <ArrowLeft size={16} /> All collections
            </Link>
          )}
          <p className="eyebrow mt-1 mb-2 max-sm:text-[11px] sm:mt-0 sm:mb-3">
            Collection · {photos.length} {photos.length === 1 ? "photo" : "photos"}
          </p>
          <h1 className="display text-[34px] leading-[1.1] sm:text-hero sm:leading-[1.05]">{collection.title}</h1>
          {collection.description && (
            <p className="mt-2.5 max-w-[600px] whitespace-pre-line text-body leading-[1.55] text-muted sm:mt-4 sm:text-lede sm:leading-[1.6]">
              {collection.description}
            </p>
          )}
        </section>

        <section aria-label="Photos" className="page pb-16 sm:pb-24">
          {photos.length === 0 ? (
            <p className="text-muted">Photographs will appear here as they are added to this collection.</p>
          ) : (
            <CollectionGallery photos={photos} slug={slug} title={collection.title} allowDownloads={collection.allowDownloads}>
              <JustifiedGrid photos={photos} slug={slug} hrefFor={(photo) => `?photo=${photo.id}`} />
            </CollectionGallery>
          )}
        </section>

        {next && <NextCollection collection={next} />}
      </main>
      <SiteFooter />
    </>
  );
}
