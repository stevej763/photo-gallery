package uk.stevelab.api.tags;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TagService {
    private final JdbcClient jdbcClient;

    public TagService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public List<TagResponse> list() {
        return jdbcClient.sql("""
                SELECT id, slug, label, created_at FROM tags ORDER BY label
                """).query(this::mapTag).list();
    }

    public List<TagWithCountResponse> listWithCounts() {
        return jdbcClient.sql("""
                SELECT t.id, t.slug, t.label, t.created_at,
                       COUNT(pt.photo_id) AS photo_count
                FROM tags t
                LEFT JOIN photo_tags pt ON pt.tag_id = t.id
                GROUP BY t.id, t.slug, t.label, t.created_at
                ORDER BY t.label
                """).query(this::mapTagWithCount).list();
    }

    @Transactional
    public TagResponse create(TagRequest request) {
        UUID id = UUID.randomUUID();
        String slug = generateSlug(request.label());
        try {
            jdbcClient.sql("""
                    INSERT INTO tags (id, slug, label) VALUES (:id, :slug, :label)
                    """)
                    .param("id", id)
                    .param("slug", slug)
                    .param("label", request.label())
                    .update();
        } catch (DataIntegrityViolationException e) {
            throw new TagSlugConflictException(slug);
        }
        return getById(id);
    }

    @Transactional
    public TagResponse update(UUID id, TagRequest request) {
        int updated = jdbcClient.sql("""
                UPDATE tags SET label = :label WHERE id = :id
                """)
                .param("id", id)
                .param("label", request.label())
                .update();
        if (updated == 0) throw new TagNotFoundException(id);
        return getById(id);
    }

    @Transactional
    public void delete(UUID id) {
        int deleted = jdbcClient.sql("DELETE FROM tags WHERE id = :id").param("id", id).update();
        if (deleted == 0) throw new TagNotFoundException(id);
    }

    public List<TagPhotoResponse> listPhotosForTag(String slug) {
        // Fetch all matching rows: one row per photo-tag combination
        List<PhotoTagRow> rows = jdbcClient.sql("""
                SELECT p.id AS photo_id, v.width, v.height,
                       c.slug AS collection_slug, c.title AS collection_title,
                       t.id AS tag_id, t.slug AS tag_slug, t.label AS tag_label, t.created_at AS tag_created_at
                FROM tags target_tag
                JOIN photo_tags pt_target ON pt_target.tag_id = target_tag.id
                JOIN photos p ON p.id = pt_target.photo_id
                JOIN collections c ON c.id = p.collection_id
                JOIN photo_variants v ON v.photo_id = p.id AND v.variant = CAST('DISPLAY' AS photo_variant_kind)
                JOIN photo_tags pt ON pt.photo_id = p.id
                JOIN tags t ON t.id = pt.tag_id
                WHERE target_tag.slug = :slug
                  AND c.visibility = CAST('PUBLIC' AS collection_visibility)
                ORDER BY p.id, t.label
                """).param("slug", slug).query((resultSet, rowNumber) -> new PhotoTagRow(
                resultSet.getObject("photo_id", UUID.class),
                resultSet.getInt("width"),
                resultSet.getInt("height"),
                resultSet.getString("collection_slug"),
                resultSet.getString("collection_title"),
                resultSet.getObject("tag_id", UUID.class),
                resultSet.getString("tag_slug"),
                resultSet.getString("tag_label"),
                resultSet.getObject("tag_created_at", OffsetDateTime.class))).list();

        // Aggregate rows into TagPhotoResponse, grouping tags per photo
        Map<UUID, TagPhotoResponse> photosById = new LinkedHashMap<>();
        for (PhotoTagRow row : rows) {
            TagResponse tag = new TagResponse(row.tagId(), row.tagSlug(), row.tagLabel(), row.tagCreatedAt());
            if (!photosById.containsKey(row.photoId())) {
                List<TagResponse> tags = new ArrayList<>();
                tags.add(tag);
                photosById.put(row.photoId(), new TagPhotoResponse(row.photoId(), row.width(), row.height(), row.collectionSlug(), row.collectionTitle(), tags));
            } else {
                photosById.get(row.photoId()).tags().add(tag);
            }
        }
        return new ArrayList<>(photosById.values());
    }

    private TagResponse getById(UUID id) {
        return jdbcClient.sql("""
                SELECT id, slug, label, created_at FROM tags WHERE id = :id
                """).param("id", id).query(this::mapTag).optional()
                .orElseThrow(() -> new TagNotFoundException(id));
    }

    private TagResponse mapTag(ResultSet resultSet, int rowNumber) throws SQLException {
        return new TagResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("slug"),
                resultSet.getString("label"),
                resultSet.getObject("created_at", OffsetDateTime.class));
    }

    private TagWithCountResponse mapTagWithCount(ResultSet resultSet, int rowNumber) throws SQLException {
        return new TagWithCountResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("slug"),
                resultSet.getString("label"),
                resultSet.getInt("photo_count"),
                resultSet.getObject("created_at", OffsetDateTime.class));
    }

    private String generateSlug(String label) {
        return label.toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .trim()
                .replaceAll("\\s+", "-");
    }

    private record PhotoTagRow(UUID photoId, int width, int height, String collectionSlug, String collectionTitle,
                               UUID tagId, String tagSlug, String tagLabel, OffsetDateTime tagCreatedAt) {
    }
}
