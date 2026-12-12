package uk.stevelab.api.collections;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * slug: optional. On create, one is generated from the title when it is left out. On update, leaving it out
 * keeps the current slug (renaming a collection does not change links already shared).
 * homepage: optional, false when left out. Only a public collection can be the homepage.
 * allowDownloads: optional. Left out, it is false on create and unchanged on update.
 */
public record CollectionRequest(
        @Size(max = 160) @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") String slug,
        @NotBlank @Size(max = 255) String title,
        @Size(max = 10_000) String description,
        @NotNull CollectionVisibility visibility,
        Boolean homepage,
        @Size(min = 4, max = 128) String accessPin,
        Boolean allowDownloads) {
}
