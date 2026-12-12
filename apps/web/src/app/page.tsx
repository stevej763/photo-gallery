import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "@/components/icons";
import { JustifiedGrid } from "@/components/JustifiedGrid";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getPhotos, getPublicCollections, type Collection } from "@/lib/api";
import { imageUrl, srcSet } from "@/lib/images";
import { linkPreview } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";

const FEATURED_PHOTO_COUNT = 7;
const DESCRIPTION = "Photography by Steve.";

/** The homepage's link preview shows the featured collection's cover. */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const featured = (await getPublicCollections()).find((collection) => collection.homepage);
  return {
    description: DESCRIPTION,
    ...linkPreview({ title: SITE_NAME, description: DESCRIPTION, path: "/", slug: featured?.slug, cover: featured?.cover }),
  };
}

export default async function Home() {
  // Always render per request. Without this, a build with no API reachable (as in Docker) finds no
  // featured collection, prerenders the page as static, and then fails at runtime once one exists,
  // because the photo list is fetched with no-store.
  await connection();
  const collections = await getPublicCollections();
  const featured = collections.find((collection) => collection.homepage) ?? null;
  // The cover is already shown large above the grid, so leave it out of the selection.
  const featuredPhotos = featured
    ? (await getPhotos(featured.slug)).filter((photo) => photo.id !== featured.cover?.id).slice(0, FEATURED_PHOTO_COUNT)
    : [];

  return (
    <>
      <SiteHeader />
      <main>
        {featured && <Featured collection={featured} photos={featuredPhotos} />}

        <section id="collections" className="page scroll-mt-4 py-20 sm:py-[120px]">
          <div className="mb-8 flex items-baseline gap-4 sm:mb-10">
            {/* Without a featured collection, this heading is the page's h1. */}
            {featured ? (
              <h2 className="display text-[32px] sm:text-section">Collections</h2>
            ) : (
              <h1 className="display text-[32px] sm:text-section">Collections</h1>
            )}
            <span className="text-body text-muted">
              {collections.length} {collections.length === 1 ? "collection" : "collections"}
            </span>
          </div>
          {collections.length === 0 ? (
            <p className="text-muted">Collections will appear here once they are published.</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-x-8 gap-y-12">
              {collections.map((collection) => <CollectionCard key={collection.slug} collection={collection} />)}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Featured({ collection, photos }: { collection: Collection; photos: Awaited<ReturnType<typeof getPhotos>> }) {
  const href = `/collections/${collection.slug}`;
  const cover = collection.cover;
  return (
    <section aria-label="Featured collection" className="page pt-6 sm:pt-12">
      {cover && (
        <Link href={href} aria-label={`Open ${collection.title}`} className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- the API generates the sizes */}
          <img
            src={imageUrl(collection.slug, cover.id, "grid")}
            srcSet={srcSet(collection.slug, cover, ["grid-small", "grid", "display"])}
            sizes="min(100vw - 2 * var(--page-pad), 1360px)"
            alt=""
            fetchPriority="high"
            className="block aspect-[2/1] w-full object-cover"
            style={{ backgroundColor: cover.dominantColor ?? "var(--color-soft)" }}
          />
        </Link>
      )}
      <div className="mt-4 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end sm:gap-4">
        <div>
          <p className="eyebrow mb-1.5">Featured collection</p>
          <h1 className="display text-[26px] sm:text-[28px]">{collection.title}</h1>
        </div>
        <Link href={href} className="inline-flex min-h-(--touch-min) items-center gap-2 text-body text-accent hover:underline">
          View all {collection.photoCount} {collection.photoCount === 1 ? "photo" : "photos"} <ArrowRight size={18} />
        </Link>
      </div>
      {photos.length > 0 && (
        <div className="mt-6 sm:mt-8">
          <JustifiedGrid photos={photos} slug={collection.slug} hrefFor={(photo) => `${href}?photo=${photo.id}`} />
        </div>
      )}
    </section>
  );
}

function CollectionCard({ collection }: { collection: Collection }) {
  const cover = collection.cover;
  return (
    <Link href={`/collections/${collection.slug}`} className="group block">
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- the API generates the sizes
        <img
          src={imageUrl(collection.slug, cover.id, "grid-small")}
          srcSet={srcSet(collection.slug, cover, ["grid-small", "grid"])}
          sizes="(min-width: 1440px) 432px, (min-width: 1104px) 33vw, (min-width: 752px) 50vw, 100vw"
          alt=""
          loading="lazy"
          className="block aspect-[4/3] w-full object-cover transition-opacity group-hover:opacity-90"
          style={{ backgroundColor: cover.dominantColor ?? "var(--color-soft)" }}
        />
      ) : (
        <div className="aspect-[4/3] w-full bg-soft" />
      )}
      <h3 className="display mt-4 mb-1 text-card-title group-hover:text-accent">{collection.title}</h3>
      <p className="text-small text-muted">
        {collection.photoCount} {collection.photoCount === 1 ? "photo" : "photos"}
      </p>
    </Link>
  );
}
