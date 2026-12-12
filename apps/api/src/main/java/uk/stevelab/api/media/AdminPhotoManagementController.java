package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    @GetMapping
    List<AdminPhotoResponse> list() {
        return adminPhotoService.list();
    }

    @PutMapping("/{id}")
    void update(@PathVariable UUID id, @Valid @RequestBody PhotoMetadataRequest request) {
        adminPhotoService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id) {
        adminPhotoService.delete(id);
    }

    @GetMapping("/{id}/thumbnail")
    ResponseEntity<byte[]> thumbnail(@PathVariable UUID id) {
        PhotoReadService.PhotoContent photo = adminPhotoService.image(id, "THUMBNAIL");
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }

    @GetMapping("/{id}/display")
    ResponseEntity<byte[]> display(@PathVariable UUID id) {
        PhotoReadService.PhotoContent photo = adminPhotoService.image(id, "DISPLAY");
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(photo.contentType()))
                .cacheControl(CacheControl.noStore()).body(photo.bytes());
    }
}