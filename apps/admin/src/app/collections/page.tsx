import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminHeader } from "@/components/AdminHeader";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Upload } from "@/components/icons";
import { NewCollectionDialog } from "@/components/NewCollectionDialog";
import { HomepageBadge, VisibilityBadge } from "@/components/VisibilityBadge";
import { getCollections, type Collection } from "@/lib/api";
import { collectionUrl } from "@/lib/links";
import { isAuthenticated } from "@/lib/session";
import { ADMIN_TITLE } from "@/lib/site";

export const metadata: Metadata = { title: `Collections / ${ADMIN_TITLE}` };

export default async function CollectionsPage() {
  if (!(await isAuthenticated())) redirect("/login");
  const collections = await getCollections();

  return (
    <>
      <AdminHeader />
      <main className="mx-auto max-w-[1264px] px-4 pt-12 pb-20 sm:px-8">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-[32px] font-semibold tracking-[-0.01em]">Collections</h1>
            <p className="mt-1.5 text-muted">Newest first. Click one to add photos or change who can see it.</p>
          </div>
          <NewCollectionDialog />
        </div>

        {collections.length === 0 ? (
          <p className="card p-8 text-center text-muted">No collections yet. Create one to start adding photos.</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-6">
            {collections.map((collection) => <CollectionCard key={collection.id} collection={collection} />)}
          </div>
        )}
      </main>
    </>
  );
}

function CollectionCard({ collection }: { collection: Collection }) {
  const href = `/collections/${collection.id}`;
  const cover = collection.cover;
  return (
    <article className="card overflow-hidden">
      {cover ? (
        // The title link below names the collection; this one would only repeat it for screen readers.
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API at the right size */}
          <img
            src={`/api/admin/photos/${cover.id}/grid-small`}
            alt=""
            loading="lazy"
            className="block aspect-[3/2] w-full object-cover"
            style={{ backgroundColor: cover.dominantColor ?? "var(--color-soft)" }}
          />
        </Link>
      ) : (
        <Link href={href} tabIndex={-1} aria-hidden="true" className="flex aspect-[3/2] flex-col items-center justify-center gap-2 bg-soft text-sm text-muted">
          <Upload size={22} /> No photos yet: add some
        </Link>
      )}
      <div className="pt-4 pr-4 pb-3 pl-5">
        <h2 className="text-lg font-semibold">
          <Link href={href} className="hover:text-accent">{collection.title}</Link>
        </h2>
        <div className="mt-2.5 flex min-h-11 flex-wrap items-center gap-2">
          <VisibilityBadge visibility={collection.visibility} />
          {collection.homepage && <HomepageBadge />}
          <span className="text-sm text-muted">
            {collection.photoCount} {collection.photoCount === 1 ? "photo" : "photos"}
          </span>
          {collection.visibility !== "PUBLIC" && (
            <span className="ml-auto">
              <CopyLinkButton url={collectionUrl(collection.slug)} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
