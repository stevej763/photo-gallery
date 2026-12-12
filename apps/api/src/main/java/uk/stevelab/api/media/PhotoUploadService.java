package uk.stevelab.api.media;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import uk.stevelab.api.collections.CollectionService;

@Service
public class PhotoUploadService {
    private static final List<String> ACCEPTED_CONTENT_TYPES = List.of("image/jpeg", "image/png", "image/webp");

    private final CollectionService collectionService;
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;

    public PhotoUploadService(CollectionService collectionService, JdbcClient jdbcClient, MediaStorageService mediaStorageService) {
        this.collectionService = collectionService;
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
    }

    @Transactional
    public PhotoUploadResponse upload(UUID collectionId, MultipartFile file) {
        collectionService.requireExists(collectionId);
        validate(file);
        byte[] original;
        try {
            original = file.getBytes();
        } catch (IOException exception) {
            throw new IllegalArgumentException("The uploaded image could not be read.", exception);
        }
        ImageVariants.Result image = ImageVariants.generate(original);
        UUID photoId = UUID.randomUUID();
        String baseKey = "photos/%s".formatted(photoId);
        String filename = safeFilename(file.getOriginalFilename());

        List<String> storedKeys = new ArrayList<>();
        try {
            String originalKey = baseKey + "/original/" + filename;
            store(storedKeys, originalKey, file.getContentType(), original);
            for (Map.Entry<PhotoVariantKind, ImageVariants.Rendition> entry : image.renditions().entrySet()) {
                store(storedKeys, objectKey(baseKey, entry.getKey()), "image/jpeg", entry.getValue().bytes());
            }
            insertPhoto(photoId, collectionId, image.dominantColor());
            insertVariant(photoId, PhotoVariantKind.ORIGINAL, originalKey, filename, file.getContentType(), original.length,
                    image.width(), image.height());
            for (Map.Entry<PhotoVariantKind, ImageVariants.Rendition> entry : image.renditions().entrySet()) {
                ImageVariants.Rendition rendition = entry.getValue();
                insertVariant(photoId, entry.getKey(), objectKey(baseKey, entry.getKey()), filename, "image/jpeg",
                        rendition.bytes().length, rendition.width(), rendition.height());
            }
        } catch (RuntimeException exception) {
            // Don't leave orphaned files behind when storage or the database fails part way.
            mediaStorageService.delete(storedKeys);
            throw exception;
        }
        return new PhotoUploadResponse(photoId, image.width(), image.height());
    }

    private static String objectKey(String baseKey, PhotoVariantKind kind) {
        return baseKey + "/" + kind.urlName() + ".jpg";
    }

    private void store(List<String> storedKeys, String objectKey, String contentType, byte[] data) {
        mediaStorageService.put(objectKey, contentType, data);
        storedKeys.add(objectKey);
    }

    private void insertPhoto(UUID photoId, UUID collectionId, String dominantColor) {
        // Lock the collection so concurrent uploads (or a reorder) can't hand out the same sort_order.
        jdbcClient.sql("SELECT id FROM collections WHERE id = :collectionId FOR UPDATE")
                .param("collectionId", collectionId).query(UUID.class).single();
        jdbcClient.sql("""
                INSERT INTO photos (id, collection_id, dominant_color, sort_order)
                VALUES (:id, :collectionId, :dominantColor,
                        COALESCE((SELECT MAX(sort_order) + 1 FROM photos WHERE collection_id = :collectionId), 0))
                """)
                .param("id", photoId)
                .param("collectionId", collectionId)
                .param("dominantColor", dominantColor)
                .update();
    }

    private void validate(MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Select an image to upload.");
        if (!ACCEPTED_CONTENT_TYPES.contains(file.getContentType())) throw new IllegalArgumentException("Only JPEG, PNG, and WebP images are supported.");
    }

    private void insertVariant(UUID photoId, PhotoVariantKind variant, String objectKey, String filename, String contentType,
            int bytes, int width, int height) {
        jdbcClient.sql("""
                INSERT INTO photo_variants (photo_id, variant, object_key, original_filename, content_type, size_bytes, width, height)
                VALUES (:photoId, CAST(:variant AS photo_variant_kind), :objectKey, :filename, :contentType, :bytes, :width, :height)
                """)
                .param("photoId", photoId).param("variant", variant.name()).param("objectKey", objectKey).param("filename", filename)
                .param("contentType", contentType).param("bytes", bytes).param("width", width).param("height", height).update();
    }

    private String safeFilename(String filename) {
        String normalized = filename == null ? "upload" : filename.replaceAll("[^a-zA-Z0-9._-]", "-");
        return normalized.isBlank() ? "upload" : normalized;
    }
}
