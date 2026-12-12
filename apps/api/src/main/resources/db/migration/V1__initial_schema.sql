CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE collection_visibility AS ENUM ('PUBLIC', 'UNLISTED', 'PRIVATE');
-- Long edge: THUMBNAIL 480, GRID_SMALL 600, GRID 1200, DISPLAY 2048, DOWNLOAD 3840. ORIGINAL is the upload as sent.
CREATE TYPE photo_variant_kind AS ENUM ('ORIGINAL', 'THUMBNAIL', 'GRID_SMALL', 'GRID', 'DISPLAY', 'DOWNLOAD');
CREATE TYPE entitlement_status AS ENUM ('PENDING', 'GRANTED', 'REVOKED');

CREATE TABLE collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(160) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    visibility collection_visibility NOT NULL DEFAULT 'PRIVATE',
    access_pin_hash VARCHAR(255),
    cover_photo_id UUID,
    is_homepage BOOLEAN NOT NULL DEFAULT FALSE,
    allow_downloads BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT private_collections_require_pin CHECK (
        visibility <> 'PRIVATE' OR access_pin_hash IS NOT NULL
    )
);

CREATE TABLE photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    caption TEXT,
    dominant_color VARCHAR(7),
    taken_at TIMESTAMP WITH TIME ZONE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE collections
    ADD CONSTRAINT collections_cover_photo_id_fkey
    FOREIGN KEY (cover_photo_id) REFERENCES photos(id) ON DELETE SET NULL;

CREATE TABLE photo_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    variant photo_variant_kind NOT NULL,
    object_key VARCHAR(512) NOT NULL UNIQUE,
    original_filename VARCHAR(255),
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    width INTEGER,
    height INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (photo_id, variant)
);

CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    label VARCHAR(120) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE photo_tags (
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (photo_id, tag_id)
);

CREATE TABLE collection_access_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE download_entitlements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    email VARCHAR(320) NOT NULL,
    status entitlement_status NOT NULL DEFAULT 'PENDING',
    provider_reference VARCHAR(255) UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX photos_collection_sort_idx ON photos (collection_id, sort_order, created_at);
CREATE INDEX photo_tags_tag_idx ON photo_tags (tag_id, photo_id);
CREATE INDEX collections_visibility_published_idx ON collections (visibility, published_at DESC);
CREATE UNIQUE INDEX collections_single_homepage_idx ON collections (is_homepage) WHERE is_homepage = TRUE;
CREATE INDEX download_entitlements_photo_email_idx ON download_entitlements (photo_id, email);
