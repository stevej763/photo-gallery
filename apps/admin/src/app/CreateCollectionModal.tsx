"use client";

import { useState } from "react";

export default function CreateCollectionModal({ createAction }: { createAction: (formData: FormData) => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [visibility, setVisibility] = useState("PRIVATE");

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Create collection</button>
      {open && (
        <div className="modalBackdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="collectionModal" role="dialog" aria-modal="true" aria-labelledby="create-collection-title" onClick={(event) => event.stopPropagation()}>
            <button className="modalClose" type="button" onClick={() => setOpen(false)} aria-label="Close create collection form">Close</button>
            <form className="collectionForm" action={createAction}>
              <h2 id="create-collection-title">Create collection</h2>
              <label>Title<input name="title" required maxLength={255} /></label>
              <label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
              <label>Description<textarea name="description" rows={3} maxLength={10000} /></label>
              <label>Visibility<select name="visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="PRIVATE">Private</option><option value="UNLISTED">Unlisted</option><option value="PUBLIC">Public</option></select></label>
              {visibility === "PUBLIC" && <label className="checkboxLabel"><input name="homepage" type="checkbox" />Use as homepage collection</label>}
              {visibility === "PRIVATE" && <label>Access PIN<input name="accessPin" type="password" minLength={4} maxLength={128} required /></label>}
              <button type="submit">Create collection</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
