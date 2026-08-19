type Tag = { id: string; slug: string; label: string; createdAt: string };

async function getTags(): Promise<Tag[]> {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}/api/v1/tags`, {
      next: { revalidate: 60 },
    });
    if (!response.ok) return [];
    return response.json() as Promise<Tag[]>;
  } catch {
    return [];
  }
}

export default async function TagsPage() {
  const tags = await getTags();

  return (
    <main className="collectionPage">
      <header className="siteHeader">
        <a className="wordmark" href="/">STEVE&apos;S PHOTOS</a>
        <a href="/collections">All collections</a>
      </header>
      <section className="collectionIntro">
        <p className="eyebrow">Browse by tag</p>
        <h1>Tags</h1>
        {tags.length === 0 ? (
          <p className="collectionNote">No tags yet.</p>
        ) : (
          <div className="tagCloud">
            {tags.map((tag) => (
              <a key={tag.id} href={`/tags/${tag.slug}`} className="tagCloudItem">
                {tag.label}
              </a>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
