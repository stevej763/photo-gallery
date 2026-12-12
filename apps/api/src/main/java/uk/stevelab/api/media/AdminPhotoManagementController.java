package uk.stevelab.api.media;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/photos")
public class AdminPhotoManagementController {
    private final AdminPhotoService adminPhotoService;

    public AdminPhotoManagementController(AdminPhotoService adminPhotoService) {
        this.adminPhotoService = adminPhotoService;
    }

    @PutMapping("/{id}/caption")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void updateCaption(@PathVariable UUID id, @Valid @RequestBody CaptionRequest request) {
        adminPhotoService.updateCaption(id, request.caption());
    }

    @PostMapping("/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void move(@Valid @RequestBody MovePhotosRequest request) {
        adminPhotoService.move(request.photoIds(), request.collectionId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id) {
        adminPhotoService.delete(id);
    }

    /** variant: thumbnail, grid-small, grid or display. */
    @GetMapping("/{id}/{variant}")
    ResponseEntity<byte[]> image(@PathVariable UUID id, @PathVariable String variant) {
        PhotoVariantKind kind = PhotoVariantKind.viewable(variant).orElse(null);
        if (kind == null) return ResponseEntity.notFound().build();
        PhotoReadService.PhotoContent photo = adminPhotoService.image(id, kind);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }
}
