package uk.stevelab.api.collections;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CollectionAccessRequest(@NotBlank @Size(max = 128) String pin) {
}