package uk.stevelab.api.media;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** A collection's photos: upload, list in order, reorder. */
@RestController
@RequestMapping("/api/v1/admin/collections/{collectionId}/photos")
public class AdminPhotoController {
    private final PhotoUploadService photoUploadService;
    private final AdminPhotoService adminPhotoService;

    public AdminPhotoController(PhotoUploadService photoUploadService, AdminPhotoService adminPhotoService) {
        this.photoUploadService = photoUploadService;
        this.adminPhotoService = adminPhotoService;
    }

    @GetMapping
    List<AdminCollectionPhotoResponse> list(@PathVariable UUID collectionId) {
        return adminPhotoService.listForCollection(collectionId);
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    PhotoUploadResponse upload(@PathVariable UUID collectionId, @RequestParam("file") MultipartFile file) {
        return photoUploadService.upload(collectionId, file);
    }

    @PutMapping("/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reorder(@PathVariable UUID collectionId, @Valid @RequestBody PhotoOrderRequest request) {
        adminPhotoService.reorder(collectionId, request.photoIds());
    }
}
