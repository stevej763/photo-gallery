"use client";

import { useState } from "react";

import type { Collection } from "@/lib/api";

type UploadPhotoModalProps = {
  collections: Collection[];
  uploadAction: (formData: FormData) => void | Promise<void>;
};

export default function UploadPhotoModal({ collections, uploadAction }: UploadPhotoModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Upload photo</button>
      {open && (
        <div className="modalBackdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="uploadModal" role="dialog" aria-modal="true" aria-labelledby="upload-photo-title" onClick={(event) => event.stopPropagation()}>
            <button className="modalClose" type="button" onClick={() => setOpen(false)} aria-label="Close upload form">Close</button>
            <form className="collectionForm" action={uploadAction}>
              <h2 id="upload-photo-title">Upload photo</h2>
              <p className="formHint">Choose a collection and an image. The API will create the original, thumbnail, display, and download variants.</p>
              <label>Collection<select name="collectionId" required defaultValue=""><option value="" disabled>Choose a collection</option>{collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title} / {collection.slug}</option>)}</select></label>
              <label>Photo<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
              <button type="submit">Upload photo</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
