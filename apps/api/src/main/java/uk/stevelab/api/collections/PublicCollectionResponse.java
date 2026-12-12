package uk.stevelab.api.collections;

import com.fasterxml.jackson.annotation.JsonProperty;

/** cover is null when the collection has no photos. */
public record PublicCollectionResponse(
        String slug,
        String title,
        String description,
        CollectionVisibility visibility,
        int photoCount,
        boolean homepage,
        boolean allowDownloads,
        CoverPhoto cover) implements PublicCollectionView {

    @Override
    @JsonProperty("locked")
    public boolean locked() {
        return false;
    }
}
