"use client";

import { useState } from "react";

import type { Collection } from "@/lib/api";

type EditCollectionModalProps = {
  collection: Collection;
  updateAction: (formData: FormData) => void | Promise<void>;
  deleteAction: () => void | Promise<void>;
};

export default function EditCollectionModal({ collection, updateAction, deleteAction }: EditCollectionModalProps) {
  const [open, setOpen] = useState(false);
  const [visibility, setVisibility] = useState(collection.visibility);

  return (
    <>
      <button className="secondaryButton" type="button" onClick={() => setOpen(true)}>Edit</button>
      {open && (
        <div className="modalBackdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="collectionModal" role="dialog" aria-modal="true" aria-labelledby={`edit-collection-${collection.id}`} onClick={(event) => event.stopPropagation()}>
            <button className="modalClose" type="button" onClick={() => setOpen(false)} aria-label="Close edit collection form">Close</button>
            <form className="collectionForm" action={updateAction}>
              <h2 id={`edit-collection-${collection.id}`}>Edit collection</h2>
              <p className="readOnlyField"><span>Slug</span>/{collection.slug}</p>
              <label>Title<input name="title" defaultValue={collection.title} required maxLength={255} /></label>
              <label>Description<textarea name="description" defaultValue={collection.description ?? ""} rows={3} maxLength={10000} /></label>
              <label>Visibility<select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as Collection["visibility"])}><option value="PRIVATE">Private</option><option value="UNLISTED">Unlisted</option><option value="PUBLIC">Public</option></select></label>
              {visibility === "PRIVATE" && <label>New access PIN<input name="accessPin" type="password" minLength={4} maxLength={128} placeholder={collection.passwordProtected ? "Leave blank to keep current PIN" : "Enter a PIN"} /></label>}
              {visibility === "PUBLIC" && <label className="checkboxLabel"><input name="homepage" type="checkbox" defaultChecked={collection.homepage} disabled={collection.homepage} />{collection.homepage ? "Homepage collection" : "Set as homepage collection"}</label>}
              <button type="submit">Save changes</button>
            </form>
            {!collection.homepage && (
              <form
                action={deleteAction}
                onSubmit={(event) => {
                  const photos = collection.photoCount === 1 ? "1 photo" : `${collection.photoCount} photos`;
                  if (!confirm(`Delete "${collection.title}" and its ${photos} permanently? This cannot be undone.`)) event.preventDefault();
                }}
              >
                <button className="secondaryButton" type="submit">Delete collection</button>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
