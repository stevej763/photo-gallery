import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Collections / Steve's Photos",
};

type Collection = {
  slug: string;
  title: string;
  description: string | null;
  photoCount: number;
};

type Photo = { id: string; width: number; height: number };

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

async function getCollections() {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections`, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    return response.json() as Promise<Collection[]>;
  } catch {
    return [];
  }
}

async function getCoverPhoto(slug: string) {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/photos`, { next: { revalidate: 60 } });
    if (!response.ok) return null;
    const photos = (await response.json()) as Photo[];
    return photos[0] ?? null;
  } catch {
    return null;
  }
}

export default async function CollectionsPage() {
  const collections = await getCollections();
  const withCovers = await Promise.all(
    collections.map(async (collection) => ({ collection, cover: await getCoverPhoto(collection.slug) })),
  );

  return (
    <main className="browsePage">
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE&apos;S PHOTOS</a>
        <a href="/">Homepage</a>
      </header>
      <section className="browseIntro">
        <p className="eyebrow">Archive</p>
        <h1>Collections</h1>
      </section>
      <section className="collectionBrowseGrid" aria-label="Public collections">
        {withCovers.length === 0 ? (
          <p className="collectionNote">No public collections yet.</p>
        ) : (
          withCovers.map(({ collection, cover }) => (
            <a className="collectionBrowseCard" href={`/collections/${collection.slug}`} key={collection.slug}>
              {cover ? (
                <img
                  className="collectionBrowseImage"
                  src={`${apiBaseUrl}/api/v1/collections/${collection.slug}/photos/${cover.id}/thumbnail`}
                  alt=""
                  width={cover.width}
                  height={cover.height}
                />
              ) : (
                <div className="collectionBrowseImage" />
              )}
              <h2>{collection.title}</h2>
              {collection.description && <p>{collection.description}</p>}
              <span>{collection.photoCount} {collection.photoCount === 1 ? "photograph" : "photographs"}</span>
            </a>
          ))
        )}
      </section>
    </main>
  );
}
