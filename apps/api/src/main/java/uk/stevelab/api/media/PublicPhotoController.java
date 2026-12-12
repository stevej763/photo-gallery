package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import uk.stevelab.api.collections.AccessCookies;

@RestController
@RequestMapping("/api/v1/collections/{slug}/photos")
public class PublicPhotoController {
    private final PhotoReadService photoReadService;

    public PublicPhotoController(PhotoReadService photoReadService) {
        this.photoReadService = photoReadService;
    }

    @GetMapping
    List<CollectionPhotoResponse> list(@PathVariable String slug, HttpServletRequest request) {
        return photoReadService.list(slug, AccessCookies.token(slug, request));
    }

    @GetMapping("/{photoId}/download")
    ResponseEntity<byte[]> download(@PathVariable String slug, @PathVariable UUID photoId, HttpServletRequest request) {
        PhotoReadService.DownloadContent photo = photoReadService.getDownload(slug, photoId, AccessCookies.token(slug, request));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .header("Content-Disposition", ContentDisposition.attachment().filename(photo.filename()).build().toString())
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }

    /** variant: thumbnail, grid-small, grid or display. */
    @GetMapping("/{photoId}/{variant}")
    ResponseEntity<byte[]> image(@PathVariable String slug, @PathVariable UUID photoId, @PathVariable String variant,
            HttpServletRequest request) {
        PhotoVariantKind kind = PhotoVariantKind.viewable(variant).orElse(null);
        if (kind == null) return ResponseEntity.notFound().build();
        PhotoReadService.PhotoContent photo = photoReadService.getImage(slug, photoId, kind, AccessCookies.token(slug, request));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }
}
