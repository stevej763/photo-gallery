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

async function getCollections() {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load collections.");
  return response.json() as Promise<Collection[]>;
}

export default async function CollectionsPage() {
  const collections = await getCollections();
  return <main className="browsePage"><header className="siteHeader"><a className="wordmark" href="/">STEVE'S PHOTOS</a><a href="/">Homepage</a></header><section className="browseIntro"><p className="eyebrow">Archive / public collections</p><h1>Places, projects,<br />and the in-between.</h1></section><section className="collectionBrowseGrid" aria-label="Public collections">{collections.length === 0 ? <p className="collectionNote">No public collections yet.</p> : collections.map((collection) => <a className="collectionBrowseCard" href={`/collections/${collection.slug}`} key={collection.slug}><div className="collectionBrowseImage" /><div><p className="collectionSlug">/{collection.slug}</p><h2>{collection.title}</h2>{collection.description && <p>{collection.description}</p>}<span>{collection.photoCount} {collection.photoCount === 1 ? "photograph" : "photographs"}</span></div></a>)}</section></main>;
}
