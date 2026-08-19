package uk.stevelab.api.tags;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/tags")
public class PublicTagController {
    private final TagService tagService;

    public PublicTagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping
    List<TagResponse> list() {
        return tagService.list();
    }

    @GetMapping("/{slug}/photos")
    List<TagPhotoResponse> photos(@PathVariable String slug) {
        return tagService.listPhotosForTag(slug);
    }
}
