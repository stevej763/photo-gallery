import { PhotoLightbox } from "./PhotoLightbox";

type Collection = { slug: string; title: string; description: string | null; photoCount: number };
type Photo = { id: string; width: number; height: number };

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

async function getHomepage() {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/homepage`, { next: { revalidate: 60 } });
    if (!response.ok) return null;
    return response.json() as Promise<Collection>;
  } catch {
    return null;
  }
}

async function getPhotos(slug: string) {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/photos`, { next: { revalidate: 60 } });
    if (!response.ok) return [];
    return response.json() as Promise<Photo[]>;
  } catch {
    return [];
  }
}

export default async function Home() {
  const homepage = await getHomepage();
  const featuredPhotos = homepage ? (await getPhotos(homepage.slug)).slice(0, 6) : [];

  return (
    <main>
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE&apos;S PHOTOS</a>
        <nav aria-label="Main navigation">
          <a href="/collections">Collections</a>
          <a href="/tags">Tags</a>
          <a href="#about">About</a>
        </nav>
      </header>

      {homepage ? (
        <>
          <section className="intro">
            <p className="eyebrow">Featured</p>
            <h1>{homepage.title}</h1>
            {homepage.description && <p className="collectionDescription">{homepage.description}</p>}
            <a className="publicLink" href={`/collections/${homepage.slug}`}>View full collection</a>
          </section>
          {featuredPhotos.length > 0 && (
            <PhotoLightbox photos={featuredPhotos} apiBaseUrl={apiBaseUrl} collectionSlug={homepage.slug} />
          )}
        </>
      ) : (
        <section className="intro">
          <p className="eyebrow">Selected work / 2026</p>
          <h1>Light, place, and a little time.</h1>
          <a className="publicLink" href="/collections">Browse collections</a>
        </section>
      )}

      <footer id="about">
        <p>Available for editorial and personal projects.</p>
        <a href="mailto:hello@example.com">hello@example.com</a>
      </footer>
    </main>
  );
}
