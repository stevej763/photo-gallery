package uk.stevelab.api.media;

import jakarta.validation.constraints.Size;

/** A blank caption is stored as none. */
public record CaptionRequest(@Size(max = 10_000) String caption) {
}
