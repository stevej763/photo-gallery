package uk.stevelab.api.media;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import software.amazon.awssdk.services.s3.model.S3Exception;

@RestControllerAdvice
public class MediaExceptionHandler {
    @ExceptionHandler(PhotoNotFoundException.class)
    ResponseEntity<Map<String, String>> handleNotFound(PhotoNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(PhotoOrderConflictException.class)
    ResponseEntity<Map<String, String>> handleOrderConflict(PhotoOrderConflictException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(UploadQueueBusyException.class)
    ResponseEntity<Map<String, String>> handleQueueBusy(UploadQueueBusyException exception) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(S3Exception.class)
    ResponseEntity<Map<String, String>> handleStorageFailure(S3Exception exception) {
        if (exception.statusCode() == 507) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("message", "Photo storage is full. Free space before uploading more photos."));
        }
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of("message", "Photo storage is unavailable."));
    }
}