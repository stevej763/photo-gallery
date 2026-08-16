package uk.stevelab.api.media;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/admin/collections/{collectionId}/photos")
public class AdminPhotoController {
    private final PhotoUploadService photoUploadService;

    public AdminPhotoController(PhotoUploadService photoUploadService) {
        this.photoUploadService = photoUploadService;
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    PhotoUploadResponse upload(@PathVariable UUID collectionId, @RequestParam("file") MultipartFile file) {
        return photoUploadService.upload(collectionId, file);
    }
}