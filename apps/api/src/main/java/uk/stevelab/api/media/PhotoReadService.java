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

import uk.stevelab.api.collections.CollectionService;
import uk.stevelab.api.tags.TagResponse;

@Service
public class PhotoReadService {
    private final CollectionService collectionService;
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;

    public PhotoReadService(CollectionService collectionService, JdbcClient jdbcClient, MediaStorageService mediaStorageService) {
        this.collectionService = collectionService;
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
    }

    public List<CollectionPhotoResponse> list(String slug, String accessToken) {
        UUID collectionId = collectionService.requireAccessibleCollectionId(slug, accessToken);
        List<PhotoTagRow> rows = jdbcClient.sql("""
                SELECT photos.id, variants.width, variants.height,
                       t.id AS tag_id, t.slug AS tag_slug, t.label AS tag_label, t.created_at AS tag_created_at
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST('DISPLAY' AS photo_variant_kind)
                LEFT JOIN photo_tags pt ON pt.photo_id = photos.id
                LEFT JOIN tags t ON t.id = pt.tag_id
                WHERE photos.collection_id = :collectionId
                ORDER BY photos.sort_order, photos.created_at, t.label
                """).param("collectionId", collectionId).query(this::mapPhotoTagRow).list();
        return aggregatePhotos(rows);
    }

    public PhotoContent getDisplay(String slug, UUID photoId, String accessToken) {
        UUID collectionId = collectionService.requireAccessibleCollectionId(slug, accessToken);
        return jdbcClient.sql("""
                SELECT variants.object_key, variants.content_type
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST('DISPLAY' AS photo_variant_kind)
                WHERE photos.id = :photoId AND photos.collection_id = :collectionId
                """).param("photoId", photoId).param("collectionId", collectionId).query((resultSet, rowNumber) -> new StoredVariant(
                resultSet.getString("object_key"), resultSet.getString("content_type"))).optional()
                .map(variant -> new PhotoContent(variant.contentType(), mediaStorageService.get(variant.objectKey())))
                .orElseThrow(() -> new IllegalArgumentException("Photo not found in this collection."));
    }

    public PhotoContent getThumbnail(String slug, UUID photoId, String accessToken) {
        UUID collectionId = collectionService.requireAccessibleCollectionId(slug, accessToken);
        return jdbcClient.sql("""
                SELECT variants.object_key, variants.content_type
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST('THUMBNAIL' AS photo_variant_kind)
                WHERE photos.id = :photoId AND photos.collection_id = :collectionId
                """).param("photoId", photoId).param("collectionId", collectionId).query((resultSet, rowNumber) -> new StoredVariant(
                resultSet.getString("object_key"), resultSet.getString("content_type"))).optional()
                .map(variant -> new PhotoContent(variant.contentType(), mediaStorageService.get(variant.objectKey())))
                .orElseThrow(() -> new IllegalArgumentException("Photo not found in this collection."));
    }

    private List<CollectionPhotoResponse> aggregatePhotos(List<PhotoTagRow> rows) {
        Map<UUID, CollectionPhotoResponse> photosById = new LinkedHashMap<>();
        for (PhotoTagRow row : rows) {
            if (!photosById.containsKey(row.id())) {
                List<TagResponse> tags = new ArrayList<>();
                if (row.tag() != null) tags.add(row.tag());
                photosById.put(row.id(), new CollectionPhotoResponse(row.id(), row.width(), row.height(), tags));
            } else if (row.tag() != null) {
                photosById.get(row.id()).tags().add(row.tag());
            }
        }
        return new ArrayList<>(photosById.values());
    }

    private PhotoTagRow mapPhotoTagRow(ResultSet resultSet, int rowNumber) throws SQLException {
        return new PhotoTagRow(
                resultSet.getObject("id", UUID.class),
                resultSet.getInt("width"),
                resultSet.getInt("height"),
                TagResponse.fromResultSet(resultSet));
    }

    public record PhotoContent(String contentType, byte[] bytes) {
    }

    private record StoredVariant(String objectKey, String contentType) {
    }

    private record PhotoTagRow(UUID id, int width, int height, TagResponse tag) {
    }
}
