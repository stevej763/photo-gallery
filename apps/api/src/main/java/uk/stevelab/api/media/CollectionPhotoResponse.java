package uk.stevelab.api.media;

import java.util.UUID;

/** width and height are the DISPLAY variant's. caption and dominantColor may be null. */
public record CollectionPhotoResponse(UUID id, int width, int height, String caption, String dominantColor) {
}
