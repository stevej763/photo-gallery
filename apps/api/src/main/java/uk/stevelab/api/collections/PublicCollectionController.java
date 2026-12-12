package uk.stevelab.api.collections;

import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    /** Public collections. The homepage collection is the one with homepage: true, if any. */
    @GetMapping
    List<PublicCollectionResponse> listPublic() {
        return collectionService.listPublic();
    }

    @GetMapping("/{slug}")
    PublicCollectionView get(@PathVariable String slug, HttpServletRequest request) {
        return collectionService.getPublic(slug, AccessCookies.token(slug, request));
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
