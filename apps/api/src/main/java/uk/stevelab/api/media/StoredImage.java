package uk.stevelab.api.media;

import java.util.UUID;

/**
 * Where one size of a photo is stored. The bytes behind a photo id and size never change, so the ETag only
 * needs those two. privateCollection: only the visitor's own browser may cache it (private collections, the admin).
 * indexable: search engines may index it (public collections only; unlisted and private images are sent noindex).
 */
public record StoredImage(UUID photoId, PhotoVariantKind kind, String objectKey, String contentType, boolean privateCollection,
        boolean indexable) {
    public String etag() {
        return "\"" + photoId + "-" + kind.urlName() + "\"";
    }
}
