package uk.stevelab.api.media;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/collections/{slug}/photos")
public class PublicPhotoController {
    private final PhotoReadService photoReadService;

    public PublicPhotoController(PhotoReadService photoReadService) {
        this.photoReadService = photoReadService;
    }

    @GetMapping
    List<CollectionPhotoResponse> list(@PathVariable String slug, HttpServletRequest request) {
        return photoReadService.list(slug, accessToken(slug, request));
    }

    @GetMapping("/{photoId}/display")
    ResponseEntity<byte[]> display(@PathVariable String slug, @PathVariable UUID photoId, HttpServletRequest request) {
        PhotoReadService.PhotoContent photo = photoReadService.getDisplay(slug, photoId, accessToken(slug, request));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }

    @GetMapping("/{photoId}/thumbnail")
    ResponseEntity<byte[]> thumbnail(@PathVariable String slug, @PathVariable UUID photoId, HttpServletRequest request) {
        PhotoReadService.PhotoContent photo = photoReadService.getThumbnail(slug, photoId, accessToken(slug, request));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }

    private String accessToken(String slug, HttpServletRequest request) {
        if (request.getCookies() == null) return null;
        return Arrays.stream(request.getCookies()).filter(cookie -> cookie.getName().equals("frame-collection-" + slug))
                .map(Cookie::getValue).findFirst().orElse(null);
    }
}