package uk.stevelab.api.media;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.Test;

import uk.stevelab.api.IntegrationTest;

class DownloadAccessTest extends IntegrationTest {
    @Test
    void aPublicCollectionWithoutDownloadsRefuses() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(download(collection, photo))).andExpect(status().isForbidden());
        mvc.perform(get(image(collection, photo, "display"))).andExpect(status().isOk());
    }

    @Test
    void aPublicCollectionWithDownloadsServesAnAttachment() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", true);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(download(collection, photo)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"IMG_0001.jpg\""))
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(STORED_BYTES));
    }

    @Test
    void aPrivateCollectionNeedsAValidSessionEvenWithDownloadsOn() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", true);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(download(collection, photo))).andExpect(status().isForbidden());
        mvc.perform(get(download(collection, photo)).cookie(new Cookie("frame-collection-" + collection.slug(), "made-up")))
                .andExpect(status().isForbidden());
        mvc.perform(get(download(collection, photo)).cookie(expiredSession(collection))).andExpect(status().isForbidden());
        // A session for a different private collection does not count.
        Created other = createCollection("Jones family", "PRIVATE", true);
        Cookie otherSession = unlock(other.slug());
        mvc.perform(get(download(collection, photo))
                .cookie(new Cookie("frame-collection-" + collection.slug(), otherSession.getValue())))
                .andExpect(status().isForbidden());

        mvc.perform(get(download(collection, photo)).cookie(unlock(collection.slug()))).andExpect(status().isOk());
    }

    @Test
    void aPrivateCollectionWithDownloadsOffRefusesEvenWithASession() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(get(download(collection, photo)).cookie(unlock(collection.slug()))).andExpect(status().isForbidden());
    }

    @Test
    void aPhotoFromAnotherCollectionIsNotFound() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", true);
        Created other = createCollection("Hills", "PUBLIC", true);
        UUID elsewhere = addPhoto(other.id(), 0);

        mvc.perform(get(download(collection, elsewhere))).andExpect(status().isNotFound());
    }

    @Test
    void servesOnlyTheViewableVariantsByName() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", true);
        UUID photo = addPhoto(collection.id(), 0);

        for (String variant : new String[] { "thumbnail", "grid-small", "grid", "display" }) {
            mvc.perform(get(image(collection, photo, variant))).andExpect(status().isOk());
        }
        mvc.perform(get(image(collection, photo, "original"))).andExpect(status().isNotFound());
        mvc.perform(get(image(collection, photo, "DISPLAY"))).andExpect(status().isNotFound());
    }

    private static String download(Created collection, UUID photo) {
        return image(collection, photo, "download");
    }

    private static String image(Created collection, UUID photo, String variant) {
        return "/api/v1/collections/" + collection.slug() + "/photos/" + photo + "/" + variant;
    }
}
