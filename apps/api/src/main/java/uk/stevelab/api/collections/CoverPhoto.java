package uk.stevelab.api.collections;

import java.util.UUID;

/** The collection's cover: its chosen cover photo, or else its first photo by sort order. Width and height are the DISPLAY variant's. */
public record CoverPhoto(UUID id, int width, int height, String dominantColor) {
}
