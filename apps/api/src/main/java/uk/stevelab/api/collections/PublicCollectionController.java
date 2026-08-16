package uk.stevelab.api.collections;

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

    @GetMapping("/{slug}")
    CollectionResponse get(@PathVariable String slug) {
        return collectionService.getBySlug(slug);
    }

    @PostMapping("/{slug}/access")
    @ResponseStatus(HttpStatus.CREATED)
    CollectionAccessResponse verifyPin(@PathVariable String slug, @Valid @RequestBody CollectionAccessRequest request) {
        return collectionService.verifyAccessPin(slug, request.pin());
    }
}