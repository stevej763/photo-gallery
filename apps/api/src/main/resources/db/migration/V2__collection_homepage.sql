ALTER TABLE collections ADD COLUMN is_homepage BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX collections_single_homepage_idx ON collections (is_homepage) WHERE is_homepage = TRUE;