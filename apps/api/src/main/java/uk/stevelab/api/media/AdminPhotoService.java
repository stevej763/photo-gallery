package uk.stevelab.api.media;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminPhotoService {
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;

    public AdminPhotoService(JdbcClient jdbcClient, MediaStorageService mediaStorageService) {
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
    }

    public List<AdminPhotoResponse> list() {
        return jdbcClient.sql("""
                SELECT p.id, p.collection_id, c.title AS collection_title, c.slug AS collection_slug,
                       p.title, p.caption, v.width, v.height
                FROM photos p
                JOIN collections c ON c.id = p.collection_id
                JOIN photo_variants v ON v.photo_id = p.id AND v.variant = CAST('THUMBNAIL' AS photo_variant_kind)
                ORDER BY c.title, p.sort_order, p.created_at
                """).query(this::mapPhoto).list();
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
        if (updated == 0) throw new IllegalArgumentException("Photo not found.");
    }

    public PhotoReadService.PhotoContent image(UUID id, String variant) {
        return jdbcClient.sql("""
                SELECT v.object_key, v.content_type FROM photo_variants v
                WHERE v.photo_id = :id AND v.variant = CAST(:variant AS photo_variant_kind)
                """).param("id", id).param("variant", variant).query((resultSet, rowNumber) -> new StoredVariant(
                resultSet.getString("object_key"), resultSet.getString("content_type"))).optional()
                .map(storedVariant -> new PhotoReadService.PhotoContent(storedVariant.contentType(), mediaStorageService.get(storedVariant.objectKey())))
                .orElseThrow(() -> new IllegalArgumentException("Photo not found."));
    }

    private AdminPhotoResponse mapPhoto(ResultSet resultSet, int rowNumber) throws SQLException {
        return new AdminPhotoResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getObject("collection_id", UUID.class),
                resultSet.getString("collection_title"),
                resultSet.getString("collection_slug"),
                resultSet.getString("title"),
                resultSet.getString("caption"),
                resultSet.getInt("width"),
                resultSet.getInt("height"));
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private record StoredVariant(String objectKey, String contentType) {
    }
}