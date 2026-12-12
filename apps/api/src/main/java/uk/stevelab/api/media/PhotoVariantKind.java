package uk.stevelab.api.media;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/** Matches the photo_variant_kind enum in the database. Every variant except ORIGINAL is a JPEG we generate. */
public enum PhotoVariantKind {
    ORIGINAL(null, 0, 0),
    THUMBNAIL("thumbnail", 480, 0.82),
    GRID_SMALL("grid-small", 600, 0.85),
    GRID("grid", 1200, 0.86),
    DISPLAY("display", 2048, 0.88),
    DOWNLOAD("download", 3840, 0.94);

    /** The variants generated on upload, largest first so each can be scaled down from the previous one. */
    public static final List<PhotoVariantKind> GENERATED = List.of(DOWNLOAD, DISPLAY, GRID, GRID_SMALL, THUMBNAIL);

    /** Variants that can be fetched as images. DOWNLOAD has its own endpoint and permission check. */
    private static final List<PhotoVariantKind> VIEWABLE = List.of(THUMBNAIL, GRID_SMALL, GRID, DISPLAY);

    private final String urlName;
    private final int longEdge;
    private final double jpegQuality;

    PhotoVariantKind(String urlName, int longEdge, double jpegQuality) {
        this.urlName = urlName;
        this.longEdge = longEdge;
        this.jpegQuality = jpegQuality;
    }

    public String urlName() {
        return urlName;
    }

    public int longEdge() {
        return longEdge;
    }

    public double jpegQuality() {
        return jpegQuality;
    }

    /** The name used in image URLs, e.g. "grid-small". */
    public static Optional<PhotoVariantKind> viewable(String urlName) {
        return Arrays.stream(values()).filter(VIEWABLE::contains).filter(kind -> kind.urlName.equals(urlName)).findFirst();
    }
}
