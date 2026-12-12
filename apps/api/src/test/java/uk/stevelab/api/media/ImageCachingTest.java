package uk.stevelab.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.Test;

import uk.stevelab.api.IntegrationTest;

class ImageCachingTest extends IntegrationTest {
    @Test
    void aPublicImageIsCachedPubliclyForFifteenMinutesWithAnETag() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(image(collection, photo)))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=900, public"))
                .andExpect(header().string("ETag", "\"" + photo + "-display\""))
                .andExpect(header().doesNotExist("X-Robots-Tag"))
                .andExpect(content().bytes(STORED_BYTES));
    }

    @Test
    void unlistedAndPrivateImagesAreNotIndexed() throws Exception {
        Created unlisted = createCollection("Coast", "UNLISTED", false);
        UUID photo = addPhoto(unlisted.id(), 0);
        mvc.perform(get(image(unlisted, photo))).andExpect(header().string("X-Robots-Tag", "noindex"));

        Created hidden = createCollection("Smith family", "PRIVATE", false);
        UUID privatePhoto = addPhoto(hidden.id(), 0);
        mvc.perform(get(image(hidden, privatePhoto)).cookie(unlock(hidden.slug())))
                .andExpect(header().string("X-Robots-Tag", "noindex"));
    }

    @Test
    void aMatchingETagIsAnsweredWithoutReadingStorage() throws Exception {
        Created collection = createCollection("Coast", "UNLISTED", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(image(collection, photo)).header("If-None-Match", "\"" + photo + "-display\""))
                .andExpect(status().isNotModified())
                .andExpect(header().string("Cache-Control", "max-age=900, public"));
        verify(storage, never()).get(anyString());

        mvc.perform(get(image(collection, photo)).header("If-None-Match", "\"" + photo + "-grid\""))
                .andExpect(status().isOk());
    }

    @Test
    void aPrivateImageIsCachedOnlyByTheBrowserAndRevalidationChecksTheSessionAgain() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", false);
        UUID photo = addPhoto(collection.id(), 0);
        String etag = "\"" + photo + "-display\"";
        Cookie session = unlock(collection.slug());

        mvc.perform(get(image(collection, photo)).cookie(session))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=900, private"));

        mvc.perform(get(image(collection, photo)).cookie(expiredSession(collection)).header("If-None-Match", etag))
                .andExpect(status().isForbidden());
        mvc.perform(get(image(collection, photo)).cookie(session).header("If-None-Match", etag))
                .andExpect(status().isNotModified());
    }

    @Test
    void theAdminImageIsCachedPrivately() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(admin(get("/api/v1/admin/photos/" + photo + "/thumbnail")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=900, private"))
                .andExpect(header().string("ETag", "\"" + photo + "-thumbnail\""));
    }

    @Test
    void downloadsAreNeverCached() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", true);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get("/api/v1/collections/" + collection.slug() + "/photos/" + photo + "/download"))
                .andExpect(header().string("Cache-Control", "no-store"));
    }

    @Test
    void ifNoneMatchAcceptsListsWeakTagsAndAStar() {
        assertThat(ImageResponses.matches("\"a\", W/\"b\"", "\"b\"")).isTrue();
        assertThat(ImageResponses.matches("*", "\"b\"")).isTrue();
        assertThat(ImageResponses.matches("\"a\"", "\"b\"")).isFalse();
        assertThat(ImageResponses.matches(null, "\"b\"")).isFalse();
    }

    private static String image(Created collection, UUID photo) {
        return "/api/v1/collections/" + collection.slug() + "/photos/" + photo + "/display";
    }
}
