package uk.stevelab.api.media;

import java.time.OffsetDateTime;
import java.util.UUID;

/** A photo in the admin collection editor. width and height are the DISPLAY variant's; original* describe the upload. */
public record AdminCollectionPhotoResponse(
        UUID id,
        String caption,
        int width,
        int height,
        int originalWidth,
        int originalHeight,
        String originalFilename,
        String dominantColor,
        int sortOrder,
        OffsetDateTime createdAt) {
}
