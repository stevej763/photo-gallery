"use client";

import { useState } from "react";

import type { AdminPhoto, Collection, Tag } from "@/lib/api";

type PhotoCardProps = {
  photo: AdminPhoto;
  collections: Collection[];
  allTags: Tag[];
  updateAction: (formData: FormData) => void | Promise<void>;
  deleteAction: () => void | Promise<void>;
};

export default function PhotoCard({ photo, collections, allTags, updateAction, deleteAction }: PhotoCardProps) {
  const [open, setOpen] = useState(false);

  const selectedTagIds = new Set(photo.tags.map((t) => t.id));

  return (
    <>
      <button className="photoCard" type="button" onClick={() => setOpen(true)} aria-label={`Edit ${photo.title ?? "photo"}`}>
        <img src={`/api/admin/photos/${photo.id}/thumbnail`} alt={photo.title ?? "Uploaded photograph"} width={photo.width} height={photo.height} />
        <span className="photoCardLabel">{photo.title || "Untitled photo"}</span>
      </button>
      {open && (
        <div className="modalBackdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="photoModal" role="dialog" aria-modal="true" aria-labelledby={`photo-title-${photo.id}`} onClick={(event) => event.stopPropagation()}>
            <button className="modalClose" type="button" onClick={() => setOpen(false)} aria-label="Close photo editor">Close</button>
            <img className="photoModalImage" src={`/api/admin/photos/${photo.id}/display`} alt={photo.title ?? "Uploaded photograph"} />
            <form action={updateAction} className="photoModalForm">
              <h2 id={`photo-title-${photo.id}`}>Edit photo</h2>
              <label>Collection<select name="collectionId" defaultValue={photo.collectionId} required>{collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title} / {collection.slug}</option>)}</select></label>
              <label>Name<input name="title" defaultValue={photo.title ?? ""} maxLength={255} placeholder="Photo name" /></label>
              <label>Description<textarea name="description" defaultValue={photo.description ?? ""} rows={4} maxLength={10000} placeholder="Photo description" /></label>
              {allTags.length > 0 && (
                <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
                  <legend style={{ fontWeight: 500, marginBottom: "0.5rem" }}>Tags</legend>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    {allTags.map((tag) => (
                      <label key={tag.id} style={{ display: "flex", alignItems: "center", gap: "0.25rem", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          name="tagIds"
                          value={tag.id}
                          defaultChecked={selectedTagIds.has(tag.id)}
                        />
                        {tag.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <button type="submit">Save details</button>
            </form>
            <form
              action={deleteAction}
              onSubmit={(event) => { if (!confirm("Delete this photo permanently? This cannot be undone.")) event.preventDefault(); }}
            >
              <button className="secondaryButton" type="submit">Delete photo</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
