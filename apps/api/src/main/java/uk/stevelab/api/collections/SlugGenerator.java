package uk.stevelab.api.collections;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;

/** Builds collection slugs (the web address) from titles. */
public final class SlugGenerator {
    /** Leaves room under the 160-character column for a "-NNN" suffix. */
    static final int MAX_BASE_LENGTH = 150;
    static final String FALLBACK = "collection";

    private SlugGenerator() {
    }

    /** "Café at Noon!" becomes "cafe-at-noon". A title with no letters or digits becomes "collection". */
    public static String fromTitle(String title) {
        String ascii = Normalizer.normalize(title == null ? "" : title, Normalizer.Form.NFKD)
                .replaceAll("\\p{M}+", "");
        String slug = ascii.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.length() > MAX_BASE_LENGTH) {
            slug = slug.substring(0, MAX_BASE_LENGTH).replaceAll("-+$", "");
        }
        return slug.isEmpty() ? FALLBACK : slug;
    }

    /** The base itself if it is free, otherwise the first free one of base-2, base-3, and so on. */
    public static String firstFree(String base, Set<String> taken) {
        if (!taken.contains(base)) return base;
        int suffix = 2;
        while (taken.contains(base + "-" + suffix)) suffix++;
        return base + "-" + suffix;
    }
}
