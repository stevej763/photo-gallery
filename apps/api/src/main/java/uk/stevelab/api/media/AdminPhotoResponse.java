package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import uk.stevelab.api.tags.TagResponse;

public record AdminPhotoResponse(
        UUID id,
        UUID collectionId,
        String collectionTitle,
        String collectionSlug,
        String title,
        String description,
        int width,
        int height,
        List<TagResponse> tags) {
}