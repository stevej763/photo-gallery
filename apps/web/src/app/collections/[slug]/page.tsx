import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { verifyCollectionPin } from "./actions";

type Collection = {
  title: string;
  description: string | null;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
};

type Photo = { id: string; width: number; height: number };

async function getCollection(slug: string) {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}`, { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Unable to load collection.");
  return response.json() as Promise<Collection>;
}

async function getPhotos(slug: string, token?: string) {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/photos`, {
    cache: "no-store",
    headers: token ? { Cookie: `frame-collection-${slug}=${token}` } : {},
  });
  if (!response.ok) return [];
  return response.json() as Promise<Photo[]>;
}

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const { slug } = await params;
  const { error } = await searchParams;
  const collection = await getCollection(slug);
  const isPrivate = collection.visibility === "PRIVATE";
  const accessToken = (await cookies()).get(`frame-collection-${slug}`)?.value;
  const photos = await getPhotos(slug, accessToken);
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

  return <main className="collectionPage"><header className="siteHeader"><a className="wordmark" href="/">STEVE'S PHOTOS</a><a href="/collections">All collections</a></header><section className="collectionIntro"><p className="eyebrow">{isPrivate ? "Private collection" : "Collection"}</p><h1>{collection.title}</h1>{collection.description && <p className="collectionDescription">{collection.description}</p>}{isPrivate && !accessToken ? <form className="pinGate" action={verifyCollectionPin.bind(null, slug)}><label>Collection PIN<input type="password" name="pin" inputMode="numeric" autoComplete="one-time-code" required /></label>{error && <p className="pinError">The PIN was not accepted.</p>}<button type="submit">View collection</button></form> : photos.length === 0 ? <p className="collectionNote">Photographs will appear here as they are added to this collection.</p> : <div className="photoGrid">{photos.map((photo) => <img key={photo.id} src={`${apiBaseUrl}/api/v1/collections/${slug}/photos/${photo.id}/display`} alt="" width={photo.width} height={photo.height} />)}</div>}</section></main>;
}