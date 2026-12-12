package uk.stevelab.api.collections;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/v1/admin/collections")
public class AdminCollectionController {
    private final CollectionService collectionService;

    public AdminCollectionController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    /** Newest first. */
    @GetMapping
    List<AdminCollectionResponse> list() {
        return collectionService.list();
    }

    @GetMapping("/{id}")
    AdminCollectionResponse get(@PathVariable UUID id) {
        return collectionService.getAdmin(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    AdminCollectionResponse create(@Valid @RequestBody CollectionRequest request) {
        return collectionService.create(request);
    }

    @PutMapping("/{id}")
    AdminCollectionResponse update(@PathVariable UUID id, @Valid @RequestBody CollectionRequest request) {
        return collectionService.update(id, request);
    }

    @PutMapping("/{id}/cover")
    AdminCollectionResponse setCover(@PathVariable UUID id, @RequestBody CoverRequest request) {
        return collectionService.setCover(id, request.photoId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id) {
        collectionService.delete(id);
    }
}
