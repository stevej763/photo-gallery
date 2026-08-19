import { notFound } from "next/navigation";
import { PhotoLightbox } from "../../PhotoLightbox";

type Tag = { id: string; slug: string; label: string };
type TagPhoto = {
  id: string;
  width: number;
  height: number;
  collectionSlug: string;
  collectionTitle: string;
  tags: Tag[];
};

async function getTagPhotos(slug: string): Promise<TagPhoto[]> {
  const response = await fetch(
    `${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/tags/${slug}/photos`,
    { next: { revalidate: 60 } },
  );
  if (response.status === 404) notFound();
  if (!response.ok) return [];
  return response.json() as Promise<TagPhoto[]>;
}

export default async function TagPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const photos = await getTagPhotos(slug);
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

  // Group photos by collection for display
  const byCollection = new Map<string, { title: string; photos: TagPhoto[] }>();
  for (const photo of photos) {
    if (!byCollection.has(photo.collectionSlug)) {
      byCollection.set(photo.collectionSlug, { title: photo.collectionTitle, photos: [] });
    }
    byCollection.get(photo.collectionSlug)!.photos.push(photo);
  }

  return (
    <main className="collectionPage">
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE&apos;S PHOTOS</a>
        <a href="/tags">All tags</a>
      </header>
      <section className="collectionIntro">
        <p className="eyebrow">Tag</p>
        <h1>{slug}</h1>
        {photos.length === 0 && <p className="collectionNote">No photos with this tag yet.</p>}
      </section>
      {photos.length > 0 &&
        Array.from(byCollection.entries()).map(([collectionSlug, group]) => (
          <section key={collectionSlug} className="tagGroup">
            <h2>
              <a href={`/collections/${collectionSlug}`} className="collectionLink">
                {group.title}
              </a>
            </h2>
            <PhotoLightbox photos={group.photos} apiBaseUrl={apiBaseUrl} collectionSlug={collectionSlug} />
          </section>
        ))}
    </main>
  );
}
