package uk.stevelab.api.collections;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import uk.stevelab.api.RequestValidationException;

@RestControllerAdvice
public class CollectionExceptionHandler {
    @ExceptionHandler(CollectionNotFoundException.class)
    ResponseEntity<Map<String, String>> handleNotFound(CollectionNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(RequestValidationException.class)
    ResponseEntity<Map<String, String>> handleBadRequest(RequestValidationException exception) {
        return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(InvalidCollectionPinException.class)
    ResponseEntity<Map<String, String>> handleInvalidPin(InvalidCollectionPinException exception) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(TooManyPinAttemptsException.class)
    ResponseEntity<Map<String, String>> handleTooManyAttempts(TooManyPinAttemptsException exception) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(DownloadsNotAllowedException.class)
    ResponseEntity<Map<String, String>> handleDownloadsNotAllowed(DownloadsNotAllowedException exception) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", exception.getMessage()));
    }

    @ExceptionHandler(CollectionAccessDeniedException.class)
    ResponseEntity<Map<String, String>> handleAccessDenied(CollectionAccessDeniedException exception) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", exception.getMessage()));
    }
}