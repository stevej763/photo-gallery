package uk.stevelab.api.tags;

import java.time.OffsetDateTime;
import java.util.UUID;

public record TagWithCountResponse(UUID id, String slug, String label, int photoCount, OffsetDateTime createdAt) {
}
