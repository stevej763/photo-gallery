package uk.stevelab.api.tags;

import java.util.List;
import java.util.UUID;

public record TagPhotoResponse(UUID id, int width, int height, String collectionSlug, String collectionTitle, List<TagResponse> tags) {
}
