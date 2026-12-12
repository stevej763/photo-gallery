package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;

/** Every photo in the collection, in the new order. */
public record PhotoOrderRequest(@NotNull List<@NotNull UUID> photoIds) {
}
