DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM collections WHERE is_homepage = TRUE) THEN
        INSERT INTO collections (
            slug,
            title,
            description,
            visibility,
            is_homepage,
            published_at
        ) VALUES (
            'homepage',
            'Homepage',
            'Featured photographs from Steve''s Photos.',
            'PUBLIC',
            TRUE,
            CURRENT_TIMESTAMP
        );
    END IF;
END $$;