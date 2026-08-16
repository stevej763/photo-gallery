package uk.stevelab.api.collections;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CollectionRequest(
        @NotBlank @Size(max = 160) @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") String slug,
        @NotBlank @Size(max = 255) String title,
        @Size(max = 10_000) String description,
        @NotNull CollectionVisibility visibility,
        boolean homepage,
        @Size(min = 4, max = 128) String accessPin) {
}