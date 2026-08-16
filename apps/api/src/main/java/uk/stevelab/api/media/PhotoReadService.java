package uk.stevelab.api.media;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import uk.stevelab.api.collections.CollectionService;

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
        return jdbcClient.sql("""
                SELECT photos.id, variants.width, variants.height
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST('DISPLAY' AS photo_variant_kind)
                WHERE photos.collection_id = :collectionId
                ORDER BY photos.sort_order, photos.created_at
                """).param("collectionId", collectionId).query(this::mapPhoto).list();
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

    private CollectionPhotoResponse mapPhoto(ResultSet resultSet, int rowNumber) throws SQLException {
        return new CollectionPhotoResponse(resultSet.getObject("id", UUID.class), resultSet.getInt("width"), resultSet.getInt("height"));
    }

    public record PhotoContent(String contentType, byte[] bytes) {
    }

    private record StoredVariant(String objectKey, String contentType) {
    }
}