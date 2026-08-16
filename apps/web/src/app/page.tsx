type Collection = { slug: string; title: string; description: string | null; photoCount: number };
type Photo = { id: string; width: number; height: number };

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

async function getHomepage() {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/homepage`, { cache: "no-store" });
  if (!response.ok) return null;
  return response.json() as Promise<Collection>;
}

async function getPublicCollections() {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections`, { cache: "no-store" });
  if (!response.ok) return [];
  return response.json() as Promise<Collection[]>;
}

async function getPhotos(slug: string) {
  const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/collections/${slug}/photos`, { cache: "no-store" });
  if (!response.ok) return [];
  return response.json() as Promise<Photo[]>;
}

export default async function Home() {
  const [homepage, publicCollections] = await Promise.all([getHomepage(), getPublicCollections()]);
  const homepagePhotos = homepage ? (await getPhotos(homepage.slug)).slice(0, 6) : [];
  const recentCollections = await Promise.all(publicCollections.slice(0, 3).map(async (collection) => ({ collection, photos: (await getPhotos(collection.slug)).slice(0, 1) })));

  return <main><header className="siteHeader"><a className="wordmark" href="/">STEVE'S PHOTOS</a><nav aria-label="Main navigation"><a href="/collections">Collections</a><a href="#about">About</a></nav></header>{homepage ? <><section className="intro" id="work"><p className="eyebrow">Homepage collection</p><h1>{homepage.title}</h1>{homepage.description && <p className="collectionDescription">{homepage.description}</p>}<a className="publicLink" href={`/collections/${homepage.slug}`}>View full collection</a></section><section className="gallery" aria-label={`${homepage.title} photographs`}>{homepagePhotos.map((photo) => <img className="homepagePhoto" key={photo.id} src={`${apiBaseUrl}/api/v1/collections/${homepage.slug}/photos/${photo.id}/display`} alt="" width={photo.width} height={photo.height} />)}</section></> : <section className="intro" id="work"><p className="eyebrow">Selected work / 2026</p><h1>Light, place,<br />and a little time.</h1><a className="publicLink" href="/collections">Browse collections</a></section>}<section className="recentCollections"><div className="sectionHeading"><p className="eyebrow">Recently added</p><a href="/collections">Browse all collections</a></div><div className="recentCollectionGrid">{recentCollections.map(({ collection, photos }) => <a className="recentCollectionCard" href={`/collections/${collection.slug}`} key={collection.slug}>{photos[0] ? <img src={`${apiBaseUrl}/api/v1/collections/${collection.slug}/photos/${photos[0].id}/thumbnail`} alt="" width={photos[0].width} height={photos[0].height} /> : <div className="recentCollectionPlaceholder" />}<div><p className="collectionSlug">/{collection.slug}</p><h2>{collection.title}</h2><span>{collection.photoCount} {collection.photoCount === 1 ? "photograph" : "photographs"}</span></div></a>)}</div></section><footer id="about"><p>Available for editorial and personal projects.</p><a href="mailto:hello@example.com">hello@example.com</a></footer></main>;
}
