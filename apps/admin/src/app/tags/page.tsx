import { redirect } from "next/navigation";

import { createTagAction, deleteTagAction, logoutAction, updateTagAction } from "../actions";
import { listAdminTags } from "@/lib/api";
import { isAuthenticated } from "@/lib/session";

export default async function TagsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; editing?: string; creating?: string }>;
}) {
  if (!(await isAuthenticated())) redirect("/login");

  const [tags, { error, editing, creating }] = await Promise.all([listAdminTags(), searchParams]);

  return (
    <main>
      <aside>
        <strong>STEVE'S PHOTOS</strong>
        <nav>
          <a href="/collections">Collections</a>
          <a href="/photos">Photos</a>
          <a className="active" href="/tags">Tags</a>
        </nav>
        <form action={logoutAction}>
          <button className="textButton" type="submit">Sign out</button>
        </form>
      </aside>
      <section>
        <p className="eyebrow">Editorial workspace</p>
        <div className="heading">
          <h1>Tags</h1>
          {!creating && (
            <a href="/tags?creating=1">
              <button type="button">Create tag</button>
            </a>
          )}
        </div>
        {error && (
          <p className="formError">
            {error === "conflict" ? "A tag with a similar name already exists." : error === "create" ? "Could not create tag." : error === "update" ? "Could not update tag." : error === "delete" ? "Could not delete tag." : decodeURIComponent(error)}
          </p>
        )}

        {creating && (
          <form action={createTagAction} className="collectionForm" style={{ maxWidth: 480, marginBottom: "1.5rem" }}>
            <h2>Create tag</h2>
            <label>
              Label
              <input name="label" required maxLength={120} autoFocus placeholder="e.g. Landscape" />
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="submit">Create tag</button>
              <a href="/tags"><button type="button" className="secondaryButton">Cancel</button></a>
            </div>
          </form>
        )}

        <div className="collectionWorkspace">
          <div className="collectionList">
            {tags.length === 0 ? (
              <div className="empty">
                <p>No tags yet.</p>
                <span>Create a tag to start categorising photographs.</span>
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "0.5rem 1rem 0.5rem 0", fontWeight: 600 }}>Label</th>
                    <th style={{ textAlign: "left", padding: "0.5rem 1rem 0.5rem 0", fontWeight: 600 }}>Slug</th>
                    <th style={{ textAlign: "right", padding: "0.5rem 0 0.5rem 1rem", fontWeight: 600 }}>Photos</th>
                    <th style={{ textAlign: "right", padding: "0.5rem 0", fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tags.map((tag) => (
                    <tr key={tag.id} style={{ borderTop: "1px solid #eee" }}>
                      <td style={{ padding: "0.75rem 1rem 0.75rem 0" }}>
                        {editing === tag.id ? (
                          <form action={updateTagAction} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                            <input type="hidden" name="id" value={tag.id} />
                            <input name="label" defaultValue={tag.label} required maxLength={120} autoFocus style={{ width: 200 }} />
                            <button type="submit">Save</button>
                            <a href="/tags"><button type="button" className="secondaryButton">Cancel</button></a>
                          </form>
                        ) : (
                          tag.label
                        )}
                      </td>
                      <td style={{ padding: "0.75rem 1rem 0.75rem 0", color: "#666" }}>{tag.slug}</td>
                      <td style={{ padding: "0.75rem 0 0.75rem 1rem", textAlign: "right" }}>{tag.photoCount}</td>
                      <td style={{ padding: "0.75rem 0", textAlign: "right" }}>
                        {editing !== tag.id && (
                          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                            <a href={`/tags?editing=${tag.id}`}>
                              <button type="button" className="secondaryButton">Edit</button>
                            </a>
                            <form action={deleteTagAction}>
                              <input type="hidden" name="id" value={tag.id} />
                              <button type="submit" className="secondaryButton">Delete</button>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
