package uk.stevelab.api.media;

import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record PhotoMetadataRequest(
        UUID collectionId,
        @Size(max = 255) String title,
        @Size(max = 10_000) String description,
        List<UUID> tagIds) {
}