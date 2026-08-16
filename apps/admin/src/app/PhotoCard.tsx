"use client";

import { useState } from "react";

import type { AdminPhoto, Collection } from "@/lib/api";

type PhotoCardProps = {
  photo: AdminPhoto;
  thumbnail: string;
  display: string;
  collections: Collection[];
  updateAction: (formData: FormData) => void | Promise<void>;
};

export default function PhotoCard({ photo, thumbnail, display, collections, updateAction }: PhotoCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button className="photoCard" type="button" onClick={() => setOpen(true)} aria-label={`Edit ${photo.title ?? "photo"}`}>
        <img src={thumbnail} alt={photo.title ?? "Uploaded photograph"} width={photo.width} height={photo.height} />
        <span className="photoCardLabel">{photo.title || "Untitled photo"}</span>
      </button>
      {open && (
        <div className="modalBackdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="photoModal" role="dialog" aria-modal="true" aria-labelledby={`photo-title-${photo.id}`} onClick={(event) => event.stopPropagation()}>
            <button className="modalClose" type="button" onClick={() => setOpen(false)} aria-label="Close photo editor">Close</button>
            <img className="photoModalImage" src={display} alt={photo.title ?? "Uploaded photograph"} />
            <form action={updateAction} className="photoModalForm">
              <h2 id={`photo-title-${photo.id}`}>Edit photo</h2>
              <label>Collection<select name="collectionId" defaultValue={photo.collectionId} required>{collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title} / {collection.slug}</option>)}</select></label>
              <label>Name<input name="title" defaultValue={photo.title ?? ""} maxLength={255} placeholder="Photo name" /></label>
              <label>Description<textarea name="description" defaultValue={photo.description ?? ""} rows={4} maxLength={10000} placeholder="Photo description" /></label>
              <button type="submit">Save details</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
