package uk.stevelab.api.collections;

import com.fasterxml.jackson.annotation.JsonProperty;

/** A private collection seen without a valid PIN session: only enough for the PIN page. */
public record LockedCollectionResponse(String title) implements PublicCollectionView {

    @Override
    @JsonProperty("locked")
    public boolean locked() {
        return true;
    }
}
