package uk.stevelab.api.media;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import javax.imageio.ImageIO;

import net.coobird.thumbnailator.Thumbnails;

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
        try {
            byte[] original = file.getBytes();
            BufferedImage image = ImageIO.read(file.getInputStream());
            if (image == null) {
                throw new IllegalArgumentException("The uploaded file is not a readable image.");
            }
            UUID photoId = UUID.randomUUID();
            String baseKey = "photos/%s".formatted(photoId);
            String filename = safeFilename(file.getOriginalFilename());
            byte[] thumbnail = resize(image, 480, 0.82);
            byte[] display = resize(image, 1920, 0.88);
            byte[] download = resize(image, 3840, 0.94);

            List<String> storedKeys = new ArrayList<>();
            try {
                store(storedKeys, baseKey + "/original/" + filename, file.getContentType(), original);
                store(storedKeys, baseKey + "/thumbnail.jpg", "image/jpeg", thumbnail);
                store(storedKeys, baseKey + "/display.jpg", "image/jpeg", display);
                store(storedKeys, baseKey + "/download.jpg", "image/jpeg", download);
                insertPhoto(photoId, collectionId, filename, file.getContentType(), image, original, thumbnail, display, download, baseKey);
            } catch (RuntimeException exception) {
                // Don't leave orphaned files behind when storage or the database fails part way.
                mediaStorageService.delete(storedKeys);
                throw exception;
            }
            return new PhotoUploadResponse(photoId, image.getWidth(), image.getHeight());
        } catch (IOException exception) {
            throw new IllegalArgumentException("The uploaded image could not be processed.", exception);
        }
    }

    private void store(List<String> storedKeys, String objectKey, String contentType, byte[] data) {
        mediaStorageService.put(objectKey, contentType, data);
        storedKeys.add(objectKey);
    }

    private void insertPhoto(UUID photoId, UUID collectionId, String filename, String originalContentType, BufferedImage image,
            byte[] original, byte[] thumbnail, byte[] display, byte[] download, String baseKey) {
        jdbcClient.sql("""
                INSERT INTO photos (id, collection_id, title, sort_order)
                VALUES (:id, :collectionId, :title, COALESCE((SELECT MAX(sort_order) + 1 FROM photos WHERE collection_id = :collectionId), 0))
                """)
                .param("id", photoId)
                .param("collectionId", collectionId)
                .param("title", filename)
                .update();
        insertVariant(photoId, "ORIGINAL", baseKey + "/original/" + filename, filename, originalContentType, original.length, image.getWidth(), image.getHeight());
        insertVariant(photoId, "THUMBNAIL", baseKey + "/thumbnail.jpg", filename, "image/jpeg", thumbnail.length, scaledWidth(image, 480), scaledHeight(image, 480));
        insertVariant(photoId, "DISPLAY", baseKey + "/display.jpg", filename, "image/jpeg", display.length, scaledWidth(image, 1920), scaledHeight(image, 1920));
        insertVariant(photoId, "DOWNLOAD", baseKey + "/download.jpg", filename, "image/jpeg", download.length, scaledWidth(image, 3840), scaledHeight(image, 3840));
    }

    private void validate(MultipartFile file) {
        if (file.isEmpty()) throw new IllegalArgumentException("Select an image to upload.");
        if (!ACCEPTED_CONTENT_TYPES.contains(file.getContentType())) throw new IllegalArgumentException("Only JPEG, PNG, and WebP images are supported.");
    }

    private byte[] resize(BufferedImage image, int maximumDimension, double quality) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        Thumbnails.of(image).size(maximumDimension, maximumDimension).outputFormat("jpg").outputQuality(quality).toOutputStream(output);
        return output.toByteArray();
    }

    private void insertVariant(UUID photoId, String variant, String objectKey, String filename, String contentType, int bytes, int width, int height) {
        jdbcClient.sql("""
                INSERT INTO photo_variants (photo_id, variant, object_key, original_filename, content_type, size_bytes, width, height)
                VALUES (:photoId, CAST(:variant AS photo_variant_kind), :objectKey, :filename, :contentType, :bytes, :width, :height)
                """)
                .param("photoId", photoId).param("variant", variant).param("objectKey", objectKey).param("filename", filename)
                .param("contentType", contentType).param("bytes", bytes).param("width", width).param("height", height).update();
    }

    private int scaledWidth(BufferedImage image, int maximumDimension) {
        return image.getWidth() >= image.getHeight() ? Math.min(image.getWidth(), maximumDimension) : Math.round((float) image.getWidth() * Math.min(image.getHeight(), maximumDimension) / image.getHeight());
    }

    private int scaledHeight(BufferedImage image, int maximumDimension) {
        return image.getHeight() >= image.getWidth() ? Math.min(image.getHeight(), maximumDimension) : Math.round((float) image.getHeight() * Math.min(image.getWidth(), maximumDimension) / image.getWidth());
    }

    private String safeFilename(String filename) {
        String normalized = filename == null ? "upload" : filename.replaceAll("[^a-zA-Z0-9._-]", "-");
        return normalized.isBlank() ? "upload" : normalized;
    }
}