package uk.stevelab.api.collections;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/collections")
public class PublicCollectionController {
    private final CollectionService collectionService;

    public PublicCollectionController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    @GetMapping("/{slug}")
    CollectionResponse get(@PathVariable String slug) {
        return collectionService.getBySlug(slug);
    }

    @GetMapping
    List<CollectionResponse> listPublic() {
        return collectionService.listPublic();
    }

    @GetMapping("/homepage")
    ResponseEntity<CollectionResponse> homepage() {
        CollectionResponse homepage = collectionService.getHomepage();
        return homepage == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(homepage);
    }

    @PostMapping("/{slug}/access")
    @ResponseStatus(HttpStatus.CREATED)
    CollectionAccessResponse verifyPin(@PathVariable String slug, @Valid @RequestBody CollectionAccessRequest request,
            HttpServletRequest httpRequest) {
        return collectionService.verifyAccessPin(slug, request.pin(), clientIp(httpRequest));
    }

    private String clientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}