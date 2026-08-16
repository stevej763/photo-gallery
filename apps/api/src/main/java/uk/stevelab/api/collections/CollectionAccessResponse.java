package uk.stevelab.api.collections;

import java.time.OffsetDateTime;

public record CollectionAccessResponse(String token, OffsetDateTime expiresAt) {
}