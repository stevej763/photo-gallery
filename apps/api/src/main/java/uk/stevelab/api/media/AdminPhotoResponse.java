package uk.stevelab.api.media;

import java.util.UUID;

public record AdminPhotoResponse(
        UUID id,
        UUID collectionId,
        String collectionTitle,
        String collectionSlug,
        String title,
        String description,
        int width,
        int height) {
}