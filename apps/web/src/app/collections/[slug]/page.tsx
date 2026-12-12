import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { verifyCollectionPin } from "./actions";
import { PhotoLightbox } from "../../PhotoLightbox";

type Collection = {
  title: string;
  description: string | null;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
};

type Tag = { id: string; slug: string; label: string };
type Photo = { id: string; width: number; height: number; tags: Tag[] };

async function getCollection(slug: string) {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}`, { next: { revalidate: 60 } });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Unable to load collection.");
  return response.json() as Promise<Collection>;
}

async function getPhotos(slug: string, token?: string): Promise<{ status: number; photos: Photo[] }> {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/photos`, {
    cache: "no-store",
    headers: token ? { Cookie: `frame-collection-${slug}=${token}` } : {},
  });
  if (!response.ok) return { status: response.status, photos: [] };
  return { status: response.status, photos: (await response.json()) as Photo[] };
}

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const { slug } = await params;
  const { error } = await searchParams;
  const collection = await getCollection(slug);
  const isPrivate = collection.visibility === "PRIVATE";
  const accessToken = (await cookies()).get(`frame-collection-${slug}`)?.value;
  const { status, photos } = await getPhotos(slug, accessToken);
  // A missing, expired or invalid token all come back as 403: show the PIN form again.
  const locked = isPrivate && (!accessToken || status === 403);

  return (
    <main className="collectionPage">
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE&apos;S PHOTOS</a>
        <a href="/collections">All collections</a>
      </header>
      <section className="collectionIntro">
        <p className="eyebrow">{isPrivate ? "Private collection" : "Collection"}</p>
        <h1>{collection.title}</h1>
        {collection.description && <p className="collectionDescription">{collection.description}</p>}
        {locked && (
          <form className="pinGate" action={verifyCollectionPin.bind(null, slug)}>
            <label>
              Collection PIN
              <input type="password" name="pin" inputMode="numeric" autoComplete="one-time-code" required />
            </label>
            {error && (
              <p className="pinError">
                {error === "rate-limited" ? "Too many attempts. Try again in 15 minutes." : "The PIN was not accepted."}
              </p>
            )}
            <button type="submit">View collection</button>
          </form>
        )}
      </section>
      {!locked && (
        photos.length === 0 ? (
          <p className="collectionNote" style={{ padding: "0 3vw 4rem" }}>Photographs will appear here as they are added to this collection.</p>
        ) : (
          <PhotoLightbox photos={photos} collectionSlug={slug} />
        )
      )}
    </main>
  );
}
