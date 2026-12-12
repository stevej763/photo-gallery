# Frontend redesign brief

This folder is the design handoff for redesigning the public gallery (`apps/web`) and the admin portal (`apps/admin`). Read this whole file before you change any code. Then open the mockups.

- `mockups/`: one standalone HTML file per screen. Open `mockups/index.html` in a browser. The links between screens work. They are reference layouts with inline styles, not production code: rebuild them as proper components, but match the layout, spacing, type and colours.
- `screenshots/`: a full-page PNG of each mockup, for quick reference.
- `tokens.css`: colours, type and spacing, written as CSS custom properties.
- Live design canvas (Steve can open it, you may not be able to): https://claude.ai/code/artifact/2f530412-22ca-4fba-880b-d925eab7e4ab

Coloured blocks in the mockups stand in for photos. Text in `[square brackets]` stands in for real data (titles, counts, names) and must come from the API, never be hard-coded.

## Decisions already made

These came from Steve. Don't reopen them.

1. **Who uses it.** Public collections are the portfolio. Private (PIN) and unlisted collections are for **clients** and for **family and friends**.
2. **Collection size.** Under 50 photos. **No pagination and no infinite scroll.** Load a collection's photo list in one request and lazy-load the images.
3. **Tags are removed entirely**, from the public site, the admin and the database.
4. **Light and dark.** Both themes are designed. Build both from the same tokens, follow the visitor's system setting (`prefers-color-scheme`), and ask Steve before shipping whether he wants to lock it to one. The admin is light only.
5. **Keep the current identity**: Fraunces for display, Space Grotesk for UI, IBM Plex Mono for small labels, warm off-white, rust accent.

## Screens

| Mockup | Screenshot | What it is |
|---|---|---|
| `today-collection.html` | `today-collection.png` | The current collection page, for comparison. Do not build. |
| `home-light.html`, `home-dark.html` | same names | Homepage |
| `collection-light.html`, `collection-dark.html` | same names | Collection page |
| `lightbox.html` | `lightbox.png` | Photo viewer (always dark) |
| `pin-gate.html` | `pin-gate.png` | Private collection PIN page |
| `phone-collection-light.html`, `phone-collection-dark.html`, `phone-lightbox.html` | same names | Phone layouts at 390px |
| `admin-collections.html` | `admin-collections.png` | Admin: list of collections |
| `admin-editor.html` | `admin-editor.png` | Admin: one collection (upload, reorder, settings) |
| `admin-photo.html` | `admin-photo.png` | Admin: the same page with a photo selected |
| `admin-new.html` | `admin-new.png` | Admin: new collection dialog |

## Favicon

`favicon/` holds the site icon: the "S" from the Fraunces wordmark (weight 600) in off-white on the rust accent. Steve has already added `favicon.ico`, `icon.svg` and `apple-icon.png` to `apps/web/src/app/`, where Next.js picks them up by file name. Don't redraw it. To use it in the admin too, copy the same three files into `apps/admin/src/app/`. `icon-192.png` and `icon-512.png` are there for a web app manifest if you add one.

## Public site (`apps/web`)

### Layout and sizing

- Page content max width 1440px, 40px side padding (16px on phones).
- **Photo grid: justified rows that keep each photo's aspect ratio.** No square crops. Each photo is a flex item with `flex-grow` equal to its aspect ratio (width ÷ height) and `aspect-ratio` set, so every photo in a row has the same height. Pack photos into rows aiming for a row height of about **320px on desktop**. On phones, rows hold 1 to 2 photos (about 160 to 240px tall). Gap 12px desktop, 8px phone. Use the width and height the API already returns. A small pure function that splits the photo list into rows for a given container width is enough. Don't add a masonry library.
- Every photo has a placeholder background (its dominant colour, see the API changes below) so the grid doesn't jump while images load. Use `loading="lazy"` with explicit `width` and `height`.

### Image sizes

The current 480px `THUMBNAIL` is too small for the grid on high-resolution screens.

- Grid images: `srcset` with a 600px and a 1200px version (long edge) and an accurate `sizes`.
- Viewer image: 2048px long edge.
- Keep JPEG. WebP is optional.

### Homepage (`/`)

Order: header → the featured (homepage) collection's cover photo at 2:1 → its title as the page's `h1`, plus a "View all N photos" link → up to 7 photos from it in justified rows → **Collections**: every public collection as a card (cover photo at 4:3, title, photo count) → footer (existing text and email).

- The cover is `collections.cover_photo_id`, falling back to the first photo by `sort_order`.
- **No tagline or intro text.** Remove "Selected work / 2026" and "Light, place, and a little time." from the current homepage, including the fallback shown when there's no homepage collection. That fallback becomes the Collections section alone.
- `/collections` becomes a redirect to `/#collections`. Header nav: **Collections** (`/#collections`) and **About** (`#about`).

### Collection page (`/collections/[slug]`)

"← All collections" link, eyebrow "Collection · N photos", title, optional description, every photo in justified rows, then a "Next collection" band linking to the next public collection, then the footer. Private and unlisted collections show no "Next collection" band, and none of their pages link to other collections' content.

### Photo viewer

Replaces `PhotoLightbox.tsx`. See `lightbox.html` and `phone-lightbox.html`.

- The open photo is in the address as `?photo=<id>`. Opening it pushes a history entry, so the browser's Back button closes the viewer and a link to a photo can be shared.
- Top bar: collection title, counter "14 / 24", **Download** (only when the collection allows downloads), Close.
- Previous and next buttons (56px), the ← and → keys, Esc to close, swipe on touch screens. Preload the next and previous display images.
- The caption sits under the photo and only appears when one exists.
- A filmstrip of thumbnails along the bottom to jump to any photo. Hide it on phones.
- Accessibility: focus moves into the dialog and back to the photo you opened when it closes. Every button has a label. The image's `alt` is its caption, or "Photo N of M".
- Closing returns you to the same scroll position.

### PIN page

See `pin-gate.html`: lock icon, "Private collection", title, a single PIN field and a "View photos" button. The line "You'll stay signed in to this gallery for 12 hours on this device." matches the current 12-hour session. Keep the existing error messages and rate-limit handling from `actions.ts`.

### Remove

- `app/tags/` (both pages), the tag chips in the viewer, and the `Tag` types.

## Admin portal (`apps/admin`)

The admin is organised around collections. There is no separate Photos screen and no Tags screen.

- **Top bar:** "Steve's Photos" + Admin badge on the left, "View site" + "Sign out" on the right. No sidebar.
- **Collections (`/` or `/collections`):** card grid, newest first. Each card shows the cover (or an empty "No photos yet" state), title, a visibility badge (Public / Unlisted / Private · PIN, each with an icon, so colour isn't the only cue), "On homepage" where it applies, photo count, and **Copy link** on non-public collections. Clicking a card opens the editor. A "+ New collection" button opens the dialog.
- **New collection dialog:** title, who can see it (three radio cards), and a PIN when Private is chosen. **No slug field**: generate it from the title and make it unique (append `-2` and so on). Its "Create and add photos" button creates the collection and opens its editor.
- **Collection editor (`/collections/[id]`):**
  - Header: title, visibility badge, "Copy share link", and "Preview" (opens the public page).
  - **Drop zone:** drag in, or browse for, many files at once (JPEG, PNG, WebP). Files upload one at a time in the background with an overall progress bar ("Uploading 6 of 8", with Cancel) and a tile for each file in progress. A failed file shows its error on its tile with a retry. Use a route handler with per-request progress (`XMLHttpRequest` upload progress), not a server action. The route handler must check the admin session exactly as `requireAdmin()` does.
  - **Photo grid:** square tiles, which are fine here because this is for managing photos, not viewing them. Drag to reorder and persist `sort_order`. A "Cover" badge marks the cover photo. "Select" enters multi-select for moving or deleting several photos at once.
  - **Settings panel:** title, description, who can see it, PIN (masked, with "Change"), "Allow downloads" (new), "Use as homepage collection" (only shown for Public), Save, and "Delete collection" at the bottom. Keep the existing rules: the homepage collection can't be deleted, and a private collection requires a PIN.
  - **Photo selected (`admin-photo.html`):** the settings panel is replaced by the photo's details: "Photo 5 of 24" with previous and next, a preview, **Caption** (one field, replacing Name + Description), its size and upload date, "Make cover", "Move to…" another collection, "Save caption" and "Delete photo". Close returns to the settings panel.
- Replace the browser `confirm()` deletes with a small confirm dialog that names what will be deleted and says it can't be undone.
- **Styling:** the admin has no Tailwind today. Add Tailwind 4 to match `apps/web`, or use CSS modules, but use the tokens in `tokens.css` either way. Drop the monospace UI font.

### Remove

- `app/photos/` and the Photos tab, `app/tags/`, `UploadPhotoModal.tsx`, the tag checkboxes in `PhotoCard.tsx`, the slug input, and the separate photo Name field.

## API and database changes (`apps/api`)

New Flyway migrations start at `V4__`.

1. **Allow downloads:** `collections.allow_downloads BOOLEAN NOT NULL DEFAULT FALSE`. Expose it in the admin and public collection responses.
2. **Download endpoint:** serves the existing `DOWNLOAD` variant only when the collection allows downloads and the visitor has access (PIN session for private collections). Add a matching `download` value to the web proxy route `photos/[photoId]/[variant]`, sending `Content-Disposition: attachment`. The `download_entitlements` table stays unused. Payments are out of scope.
3. **New sizes:** add `GRID_SMALL` (600px) and `GRID` (1200px) variants (`ALTER TYPE photo_variant_kind ADD VALUE`, in its own migration), and change `DISPLAY` to 2048px. Generate them on upload. Add a one-off admin-triggered backfill that regenerates the variants for existing photos from `ORIGINAL`. Keep `THUMBNAIL` for the admin tiles and filmstrip.
4. **Dominant colour:** `photos.dominant_color VARCHAR(7)`, computed on upload (an average of a tiny downscale is enough) and included in the backfill.
5. **Captions:** use `photos.caption`. Drop the separate title from the UI. Public photo responses gain `caption` and `dominantColor`.
6. **Order and cover:** an admin endpoint that takes the full ordered list of photo IDs for a collection and rewrites `sort_order`. An admin field to set `cover_photo_id`. Public collection responses include the cover photo's ID, width, height and colour, so `/collections` no longer fetches every collection's photos just to find a cover.
7. **Move photos:** admin endpoint to move one or more photos to another collection.
8. **Slugs:** generated server-side from the title when none is sent.
9. **Remove tags:** drop `photo_tags` and `tags` in a migration, and delete the `tags/` package, its controllers and the tag fields in the photo responses.

## Suggested order

Each step should leave everything working.

1. API: migrations and endpoints for allow downloads, dominant colour, new sizes plus the backfill, caption, cover, order, move and slug generation. Tags stay for now.
2. Public site: tokens, header and footer, justified grid, new homepage, collection page, viewer, PIN page, light and dark.
3. Admin: Tailwind (or CSS modules), the collections list, the new collection dialog, the collection editor with multi-upload, reorder, the photo panel and the confirm dialogs.
4. Remove tags everywhere (web, admin, API, then the drop-table migration) and the unused admin screens.
5. Update `CLAUDE.md` and `README.md` to match.

## Done means

- A 40-photo collection renders in justified rows with no crops and no layout shift, at 1440px, 768px and 390px wide.
- The viewer works with the mouse, the keyboard, swipe and the browser's Back button, and a `?photo=` link opens straight to that photo.
- Download appears only on collections that allow it, and the endpoint refuses otherwise, including for a private collection without a valid PIN session.
- In the admin, Steve can create a private collection, drop 10 photos in, reorder them, pick a cover, caption one and copy the share link without leaving the editor.
- Text contrast is at least 4.5:1 in both themes, every control can be reached and used with the keyboard, and touch targets are at least 44px.
- New API logic has tests: slug generation, the download permission check, order rewriting, and the row-packing function on the web side.
- Every admin server action and route handler still checks the admin session first (see `CLAUDE.md`).
