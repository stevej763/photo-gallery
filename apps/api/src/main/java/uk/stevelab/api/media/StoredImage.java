package uk.stevelab.api.media;

import java.util.UUID;

/**
 * Where one size of a photo is stored. The bytes behind a photo id and size never change, so the ETag only
 * needs those two. privateCollection: only the visitor's own browser may cache it (private collections, the admin).
 */
public record StoredImage(UUID photoId, PhotoVariantKind kind, String objectKey, String contentType, boolean privateCollection) {
    public String etag() {
        return "\"" + photoId + "-" + kind.urlName() + "\"";
    }
}
