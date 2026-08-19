package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import uk.stevelab.api.tags.TagResponse;

public record CollectionPhotoResponse(UUID id, int width, int height, List<TagResponse> tags) {
}