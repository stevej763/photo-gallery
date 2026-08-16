package uk.stevelab.api.media;

import java.util.UUID;

public record PhotoUploadResponse(UUID id, int width, int height) {
}