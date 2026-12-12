package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import uk.stevelab.api.collections.CollectionService;
import uk.stevelab.api.collections.CollectionVisibility;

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
                SELECT photos.id, photos.caption, photos.dominant_color, variants.width, variants.height
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST('DISPLAY' AS photo_variant_kind)
                WHERE photos.collection_id = :collectionId
                ORDER BY photos.sort_order, photos.created_at
                """).param("collectionId", collectionId).query((resultSet, rowNumber) -> new CollectionPhotoResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getInt("width"),
                resultSet.getInt("height"),
                resultSet.getString("caption"),
                resultSet.getString("dominant_color"))).list();
    }

    /** One of the viewable variants (thumbnail, grid-small, grid, display), once the visitor's access is checked. */
    public StoredImage findImage(String slug, UUID photoId, PhotoVariantKind kind, String accessToken) {
        CollectionService.AccessibleCollection collection = collectionService.requireAccessibleCollection(slug, accessToken);
        StoredVariant variant = findVariant(collection.id(), photoId, kind);
        return new StoredImage(photoId, kind, variant.objectKey(), variant.contentType(),
                collection.visibility() == CollectionVisibility.PRIVATE, collection.visibility() == CollectionVisibility.PUBLIC);
    }

    public byte[] bytes(StoredImage image) {
        return mediaStorageService.get(image.objectKey());
    }

    /** The DOWNLOAD variant, only when the collection allows downloads and the visitor has access. */
    public DownloadContent getDownload(String slug, UUID photoId, String accessToken) {
        UUID collectionId = collectionService.requireDownloadableCollectionId(slug, accessToken);
        StoredVariant variant = findVariant(collectionId, photoId, PhotoVariantKind.DOWNLOAD);
        return new DownloadContent(variant.contentType(), mediaStorageService.get(variant.objectKey()),
                downloadFilename(variant.originalFilename()));
    }

    /** "IMG_2041.HEIC.png" becomes "IMG_2041.HEIC.jpg": the download is always a JPEG. */
    static String downloadFilename(String originalFilename) {
        String name = originalFilename == null || originalFilename.isBlank() ? "photo" : originalFilename;
        int dot = name.lastIndexOf('.');
        return (dot > 0 ? name.substring(0, dot) : name) + ".jpg";
    }

    private StoredVariant findVariant(UUID collectionId, UUID photoId, PhotoVariantKind kind) {
        return jdbcClient.sql("""
                SELECT variants.object_key, variants.content_type, variants.original_filename
                FROM photos
                JOIN photo_variants variants ON variants.photo_id = photos.id AND variants.variant = CAST(:variant AS photo_variant_kind)
                WHERE photos.id = :photoId AND photos.collection_id = :collectionId
                """).param("photoId", photoId).param("collectionId", collectionId).param("variant", kind.name())
                .query((resultSet, rowNumber) -> new StoredVariant(resultSet.getString("object_key"),
                        resultSet.getString("content_type"), resultSet.getString("original_filename")))
                .optional()
                .orElseThrow(() -> new PhotoNotFoundException(photoId));
    }

    public record DownloadContent(String contentType, byte[] bytes, String filename) {
    }

    private record StoredVariant(String objectKey, String contentType, String originalFilename) {
    }

}
