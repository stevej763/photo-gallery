package uk.stevelab.api.media;

import java.time.Duration;
import java.util.Arrays;
import java.util.function.Supplier;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/**
 * Image responses the browser may keep for 15 minutes. After that it asks again with If-None-Match: the caller
 * has checked access again by then, and an unchanged image is answered with 304 without reading storage.
 */
final class ImageResponses {
    static final Duration MAX_AGE = Duration.ofMinutes(15);

    private ImageResponses() {
    }

    static ResponseEntity<byte[]> cached(HttpServletRequest request, StoredImage image, Supplier<byte[]> bytes) {
        CacheControl cacheControl = image.privateCollection()
                ? CacheControl.maxAge(MAX_AGE).cachePrivate()
                : CacheControl.maxAge(MAX_AGE).cachePublic();
        HttpHeaders headers = new HttpHeaders();
        headers.setETag(image.etag());
        headers.setCacheControl(cacheControl);
        if (!image.indexable()) headers.set("X-Robots-Tag", "noindex");
        if (matches(request.getHeader(HttpHeaders.IF_NONE_MATCH), image.etag())) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).headers(headers).build();
        }
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType())).headers(headers).body(bytes.get());
    }

    /** If-None-Match is "*" or a comma-separated list of tags, which may be weak (W/"..."). */
    static boolean matches(String ifNoneMatch, String etag) {
        if (ifNoneMatch == null || ifNoneMatch.isBlank()) return false;
        return Arrays.stream(ifNoneMatch.split(","))
                .map(String::trim)
                .map(tag -> tag.startsWith("W/") ? tag.substring(2) : tag)
                .anyMatch(tag -> tag.equals("*") || tag.equals(etag));
    }
}
