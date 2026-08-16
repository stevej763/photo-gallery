import { redirect } from "next/navigation";

import { createCollectionAction, logoutAction, updateCollectionAction, updatePhotoAction, uploadPhotoAction } from "./actions";
import CreateCollectionModal from "./CreateCollectionModal";
import EditCollectionModal from "./EditCollectionModal";
import PhotoCard from "./PhotoCard";
import UploadPhotoModal from "./UploadPhotoModal";
import { getCollections, getPhotoDisplay, getPhotoThumbnail, getPhotos } from "@/lib/api";
import { isAuthenticated } from "@/lib/session";

type SearchParams = Promise<{ error?: string; tab?: string }>;
type WorkspaceTab = "collections" | "photos" | "tags";

export default async function AdminHome({ searchParams }: { searchParams: SearchParams }) {
  const { tab } = await searchParams;
  redirect(tab === "photos" ? "/photos" : tab === "tags" ? "/tags" : "/collections");
}

export async function AdminWorkspace({
  activeTab,
  searchParams,
}: {
  activeTab: WorkspaceTab;
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await isAuthenticated())) redirect("/login");

  const [collections, { error }] = await Promise.all([getCollections(), searchParams]);
  const photos = activeTab === "photos" ? await getPhotos() : [];
  const thumbnails = new Map(await Promise.all(photos.map(async (photo) => [photo.id, await getPhotoThumbnail(photo.id)] as const)));
  const displays = new Map(await Promise.all(photos.map(async (photo) => [photo.id, await getPhotoDisplay(photo.id)] as const)));
  const publicSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3002";

  return (
    <main>
      <aside>
        <strong>STEVE'S PHOTOS</strong>
        <nav>
          <a className={activeTab === "collections" ? "active" : ""} href="/collections">Collections</a>
          <a className={activeTab === "photos" ? "active" : ""} href="/photos">Photos</a>
          <a className={activeTab === "tags" ? "active" : ""} href="/tags">Tags</a>
        </nav>
        <form action={logoutAction}>
          <button className="textButton" type="submit">Sign out</button>
        </form>
      </aside>
      <section>
        <p className="eyebrow">Editorial workspace</p>
        <div className="heading">
          <h1>{activeTab === "photos" ? "Photos" : activeTab === "tags" ? "Tags" : "Collections"}</h1>
          {activeTab === "collections" && <CreateCollectionModal createAction={createCollectionAction} />}
          {activeTab === "photos" && <UploadPhotoModal collections={collections} uploadAction={uploadPhotoAction.bind(null, "selected")} />}
        </div>
        {error && <p className="formError">{decodeURIComponent(error)}</p>}

        {activeTab === "photos" && (
          <div className="photoWorkspace">
            <div className="photoAssignmentNote"><p>All uploaded photos</p><span>Photos are grouped by their assigned collection. Use Upload photo above to add another image.</span></div>
            <div className="photoGroups">{photos.length === 0 ? <div className="empty"><p>No photos uploaded yet.</p><span>Choose a collection and upload the first photograph.</span></div> : Array.from(new Map(photos.map((photo) => [photo.collectionId, { title: photo.collectionTitle, slug: photo.collectionSlug }])).entries()).map(([collectionId, collection]) => <section className="photoGroup" key={collectionId}><div className="photoGroupHeading"><h2>{collection.title}</h2><span>/{collection.slug}</span></div><div className="photoGridAdmin">{photos.filter((photo) => photo.collectionId === collectionId).map((photo) => <PhotoCard key={photo.id} photo={photo} thumbnail={thumbnails.get(photo.id) ?? ""} display={displays.get(photo.id) ?? ""} collections={collections} updateAction={updatePhotoAction.bind(null, photo.id)} />)}</div></section>)}</div>
          </div>
        )}

        {activeTab === "tags" && (
          <div className="empty">
            <p>Tags are next.</p>
            <span>Tag management will be available here.</span>
          </div>
        )}

        {activeTab === "collections" && (
          <div className="collectionWorkspace">
            <div className="collectionList" id="collections">
              {collections.length === 0 ? (
                <div className="empty">
                  <p>Your collections will appear here.</p>
                  <span>Create a collection to start organizing photographs.</span>
                </div>
              ) : collections.map((collection) => (
                <article className="collectionSummary" key={collection.id}>
                  <div className="collectionSummaryContent">
                    <h2>{collection.title}</h2>
                    <p className="collectionSlug">/{collection.slug}</p>
                    {collection.description && <p className="collectionDescription">{collection.description}</p>}
                    <a
                      className="publicLink"
                      href={`${publicSiteUrl}/collections/${collection.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View public collection
                    </a>
                  </div>
                  <div className="summaryMeta">
                    <span>{collection.visibility.toLowerCase()}{collection.passwordProtected ? " / PIN" : ""}{collection.homepage ? " / homepage" : ""}</span>
                    <strong>{collection.photoCount} {collection.photoCount === 1 ? "photo" : "photos"}</strong>
                    <EditCollectionModal collection={collection} updateAction={updateCollectionAction.bind(null, collection.id, collection.slug)} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
