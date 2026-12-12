import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminHeader } from "@/components/AdminHeader";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { CollectionEditor } from "@/components/editor/CollectionEditor";
import { ArrowLeft, Eye } from "@/components/icons";
import { VisibilityBadge } from "@/components/VisibilityBadge";
import { getCollection, getCollectionPhotos, getCollections } from "@/lib/api";
import { collectionUrl } from "@/lib/links";
import { isAuthenticated } from "@/lib/session";
import { ADMIN_TITLE } from "@/lib/site";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  if (!(await isAuthenticated())) return {};
  const collection = await getCollection((await params).id);
  return { title: `${collection?.title ?? "Collection"} / ${ADMIN_TITLE}` };
}

export default async function CollectionEditorPage({ params }: { params: Params }) {
  if (!(await isAuthenticated())) redirect("/login");
  const { id } = await params;
  const collection = await getCollection(id);
  if (!collection) notFound();
  const [photos, collections] = await Promise.all([getCollectionPhotos(id), getCollections()]);
  const shareUrl = collectionUrl(collection.slug);

  return (
    <>
      <AdminHeader />
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-20 sm:px-8">
        <Link href="/collections" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-accent">
          <ArrowLeft /> Collections
        </Link>
        <div className="mt-2 mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[32px] font-semibold tracking-[-0.01em]">{collection.title}</h1>
            <VisibilityBadge visibility={collection.visibility} />
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyLinkButton url={shareUrl} label="Copy share link" className="btn btn-secondary" />
            <a href={shareUrl} target="_blank" rel="noopener" className="btn btn-secondary">
              <Eye /> Preview <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>
        <CollectionEditor
          // A different collection starts with fresh editor state.
          key={collection.id}
          collection={collection}
          photos={photos}
          otherCollections={collections.filter((other) => other.id !== id).map(({ id, title }) => ({ id, title }))}
        />
      </main>
    </>
  );
}
