-- The admin's own password, once they have replaced the first one (ADMIN_PASSWORD). At most one row.
-- No row: the admin signs in with ADMIN_PASSWORD and is asked to change it.
-- To go back to ADMIN_PASSWORD (a forgotten password), delete the row.
CREATE TABLE admin_password (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    password_hash TEXT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
