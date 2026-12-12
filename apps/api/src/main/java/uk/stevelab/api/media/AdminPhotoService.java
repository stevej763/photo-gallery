package uk.stevelab.api.media;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import uk.stevelab.api.tags.TagResponse;

@Service
public class AdminPhotoService {
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;

    public AdminPhotoService(JdbcClient jdbcClient, MediaStorageService mediaStorageService) {
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
    }

    public List<AdminPhotoResponse> list() {
        List<PhotoTagRow> rows = jdbcClient.sql("""
                SELECT p.id, p.collection_id, c.title AS collection_title, c.slug AS collection_slug,
                       p.title, p.caption, v.width, v.height,
                       t.id AS tag_id, t.slug AS tag_slug, t.label AS tag_label, t.created_at AS tag_created_at
                FROM photos p
                JOIN collections c ON c.id = p.collection_id
                JOIN photo_variants v ON v.photo_id = p.id AND v.variant = CAST('THUMBNAIL' AS photo_variant_kind)
                LEFT JOIN photo_tags pt ON pt.photo_id = p.id
                LEFT JOIN tags t ON t.id = pt.tag_id
                ORDER BY c.title, p.sort_order, p.created_at, t.label
                """).query(this::mapRow).list();
        return aggregatePhotos(rows);
    }

    @Transactional
    public void update(UUID id, PhotoMetadataRequest request) {
        int updated = jdbcClient.sql("""
                UPDATE photos SET collection_id = :collectionId, title = :title, caption = :description, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
                """)
                .param("id", id)
                .param("collectionId", request.collectionId())
                .param("title", blankToNull(request.title()))
                .param("description", blankToNull(request.description()))
                .update();
        if (updated == 0) throw new PhotoNotFoundException(id);

        jdbcClient.sql("DELETE FROM photo_tags WHERE photo_id = :photoId").param("photoId", id).update();
        List<UUID> tagIds = request.tagIds() != null ? request.tagIds() : List.of();
        for (UUID tagId : tagIds) {
            jdbcClient.sql("INSERT INTO photo_tags (photo_id, tag_id) VALUES (:photoId, :tagId)")
                    .param("photoId", id)
                    .param("tagId", tagId)
                    .update();
        }
    }

    public PhotoReadService.PhotoContent image(UUID id, String variant) {
        return jdbcClient.sql("""
                SELECT v.object_key, v.content_type FROM photo_variants v
                WHERE v.photo_id = :id AND v.variant = CAST(:variant AS photo_variant_kind)
                """).param("id", id).param("variant", variant).query((resultSet, rowNumber) -> new StoredVariant(
                resultSet.getString("object_key"), resultSet.getString("content_type"))).optional()
                .map(storedVariant -> new PhotoReadService.PhotoContent(storedVariant.contentType(), mediaStorageService.get(storedVariant.objectKey())))
                .orElseThrow(() -> new PhotoNotFoundException(id));
    }

    @Transactional
    public void delete(UUID id) {
        List<String> objectKeys = jdbcClient.sql("SELECT object_key FROM photo_variants WHERE photo_id = :id")
                .param("id", id).query(String.class).list();
        int deleted = jdbcClient.sql("DELETE FROM photos WHERE id = :id").param("id", id).update();
        if (deleted == 0) throw new PhotoNotFoundException(id);
        mediaStorageService.deleteAfterCommit(objectKeys);
    }

    private List<AdminPhotoResponse> aggregatePhotos(List<PhotoTagRow> rows) {
        Map<UUID, AdminPhotoResponse> photosById = new LinkedHashMap<>();
        for (PhotoTagRow row : rows) {
            if (!photosById.containsKey(row.id())) {
                List<TagResponse> tags = new ArrayList<>();
                if (row.tag() != null) tags.add(row.tag());
                photosById.put(row.id(), new AdminPhotoResponse(row.id(), row.collectionId(), row.collectionTitle(),
                        row.collectionSlug(), row.title(), row.caption(), row.width(), row.height(), tags));
            } else if (row.tag() != null) {
                photosById.get(row.id()).tags().add(row.tag());
            }
        }
        return new ArrayList<>(photosById.values());
    }

    private PhotoTagRow mapRow(ResultSet resultSet, int rowNumber) throws SQLException {
        return new PhotoTagRow(
                resultSet.getObject("id", UUID.class),
                resultSet.getObject("collection_id", UUID.class),
                resultSet.getString("collection_title"),
                resultSet.getString("collection_slug"),
                resultSet.getString("title"),
                resultSet.getString("caption"),
                resultSet.getInt("width"),
                resultSet.getInt("height"),
                TagResponse.fromResultSet(resultSet));
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private record PhotoTagRow(UUID id, UUID collectionId, String collectionTitle, String collectionSlug,
                               String title, String caption, int width, int height, TagResponse tag) {
    }

    private record StoredVariant(String objectKey, String contentType) {
    }
}
