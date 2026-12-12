package uk.stevelab.api.media;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import uk.stevelab.api.collections.CollectionNotFoundException;
import uk.stevelab.api.collections.CollectionService;
import uk.stevelab.api.RequestValidationException;

@Service
public class PhotoUploadService {
    /** The JDK decodes JPEG and PNG; it has no WebP decoder. */
    private static final List<String> ACCEPTED_CONTENT_TYPES = List.of("image/jpeg", "image/png");

    private final CollectionService collectionService;
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;
    private final ImageProcessingQueue processingQueue;
    private final TransactionTemplate transactionTemplate;

    public PhotoUploadService(CollectionService collectionService, JdbcClient jdbcClient, MediaStorageService mediaStorageService,
            ImageProcessingQueue processingQueue, TransactionTemplate transactionTemplate) {
        this.collectionService = collectionService;
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
        this.processingQueue = processingQueue;
        this.transactionTemplate = transactionTemplate;
    }

    /**
     * Resizes the image (waiting its turn in the processing queue), uploads every file to storage, and only then
     * writes the rows, in a short transaction. If the rows can't be written, the files just uploaded are deleted
     * again, as far as storage allows. A crash between the two steps leaves the files behind: an accepted trade-off.
     */
    public PhotoUploadResponse upload(UUID collectionId, MultipartFile file) {
        collectionService.requireExists(collectionId);
        validate(file);
        Processed processed = processingQueue.run(() -> {
            byte[] original;
            try {
                original = file.getBytes();
            } catch (IOException exception) {
                throw new RequestValidationException("The uploaded image could not be read.", exception);
            }
            return new Processed(original, ImageVariants.generate(original));
        });
        ImageVariants.Result image = processed.image();
        UUID photoId = UUID.randomUUID();
        String baseKey = "photos/%s".formatted(photoId);
        String filename = safeFilename(file.getOriginalFilename());
        String originalKey = baseKey + "/original/" + filename;

        List<String> storedKeys = new ArrayList<>();
        try {
            store(storedKeys, originalKey, file.getContentType(), processed.original());
            for (Map.Entry<PhotoVariantKind, ImageVariants.Rendition> entry : image.renditions().entrySet()) {
                store(storedKeys, objectKey(baseKey, entry.getKey()), "image/jpeg", entry.getValue().bytes());
            }
            transactionTemplate.executeWithoutResult(status -> {
                insertPhoto(photoId, collectionId, image.dominantColor());
                insertVariant(photoId, PhotoVariantKind.ORIGINAL, originalKey, filename, file.getContentType(),
                        processed.original().length, image.width(), image.height());
                for (Map.Entry<PhotoVariantKind, ImageVariants.Rendition> entry : image.renditions().entrySet()) {
                    ImageVariants.Rendition rendition = entry.getValue();
                    insertVariant(photoId, entry.getKey(), objectKey(baseKey, entry.getKey()), filename, "image/jpeg",
                            rendition.bytes().length, rendition.width(), rendition.height());
                }
            });
        } catch (RuntimeException exception) {
            // Storage failed part way, or the rows were not written (commit failures included).
            mediaStorageService.delete(storedKeys);
            throw exception;
        }
        return new PhotoUploadResponse(photoId, image.width(), image.height());
    }

    private record Processed(byte[] original, ImageVariants.Result image) {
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
        // It may have been deleted while the image was being resized and stored.
        jdbcClient.sql("SELECT id FROM collections WHERE id = :collectionId FOR UPDATE")
                .param("collectionId", collectionId).query(UUID.class).optional()
                .orElseThrow(() -> new CollectionNotFoundException(collectionId));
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
        if (file.isEmpty()) throw new RequestValidationException("Select an image to upload.");
        if (!ACCEPTED_CONTENT_TYPES.contains(file.getContentType())) throw new RequestValidationException("Only JPEG and PNG images are supported.");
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
