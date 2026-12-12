package uk.stevelab.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.Color;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;

import uk.stevelab.api.IntegrationTest;

class AdminPhotoApiTest extends IntegrationTest {
    @Test
    void reorderRewritesSortOrder() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        UUID a = addPhoto(collection.id(), 0);
        UUID b = addPhoto(collection.id(), 1);
        UUID c = addPhoto(collection.id(), 2);

        mvc.perform(admin(json(put(order(collection)), ids(c, a, b)))).andExpect(status().isNoContent());

        mvc.perform(admin(get(photos(collection))))
                .andExpect(jsonPath("$[*].id", contains(c.toString(), a.toString(), b.toString())))
                .andExpect(jsonPath("$[*].sortOrder", contains(0, 1, 2)));
        mvc.perform(get("/api/v1/collections/coast/photos"))
                .andExpect(jsonPath("$[*].id", contains(c.toString(), a.toString(), b.toString())));
    }

    @Test
    void reorderRejectsAListThatNoLongerMatches() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        Created other = createCollection("Hills", "PUBLIC", false);
        UUID a = addPhoto(collection.id(), 0);
        UUID b = addPhoto(collection.id(), 1);
        UUID elsewhere = addPhoto(other.id(), 0);

        mvc.perform(admin(json(put(order(collection)), ids(a)))).andExpect(status().isConflict());
        mvc.perform(admin(json(put(order(collection)), ids(a, b, elsewhere)))).andExpect(status().isConflict());
        mvc.perform(admin(json(put(order(collection)), ids(a, b, b)))).andExpect(status().isBadRequest());
        mvc.perform(admin(json(put("/api/v1/admin/collections/" + UUID.randomUUID() + "/photos/order"), ids())))
                .andExpect(status().isNotFound());

        assertThat(sortOrders(collection)).isEqualTo(Map.of(a, 0, b, 1));
    }

    @Test
    void moveAppendsInTheGivenOrderAndClearsAMovedCover() throws Exception {
        Created source = createCollection("Coast", "PUBLIC", false);
        Created target = createCollection("Hills", "PUBLIC", false);
        UUID p1 = addPhoto(source.id(), 0);
        UUID p2 = addPhoto(source.id(), 1);
        UUID p3 = addPhoto(source.id(), 2);
        UUID q1 = addPhoto(target.id(), 0);
        mvc.perform(admin(json(put("/api/v1/admin/collections/" + source.id() + "/cover"), "{\"photoId\": \"" + p2 + "\"}")))
                .andExpect(status().isOk());

        mvc.perform(admin(json(post("/api/v1/admin/photos/move"),
                "{\"photoIds\": " + idArray(p3, p2) + ", \"collectionId\": \"" + target.id() + "\"}")))
                .andExpect(status().isNoContent());

        mvc.perform(admin(get(photos(target))))
                .andExpect(jsonPath("$[*].id", contains(q1.toString(), p3.toString(), p2.toString())));
        mvc.perform(admin(get("/api/v1/admin/collections/" + source.id())))
                .andExpect(jsonPath("$.photoCount").value(1))
                .andExpect(jsonPath("$.cover.id").value(p1.toString()));
    }

    @Test
    void moveRejectsUnknownPhotosAndCollections() throws Exception {
        Created source = createCollection("Coast", "PUBLIC", false);
        UUID photo = addPhoto(source.id(), 0);

        mvc.perform(admin(json(post("/api/v1/admin/photos/move"),
                "{\"photoIds\": " + idArray(photo, UUID.randomUUID()) + ", \"collectionId\": \"" + source.id() + "\"}")))
                .andExpect(status().isNotFound());
        mvc.perform(admin(json(post("/api/v1/admin/photos/move"),
                "{\"photoIds\": " + idArray(photo) + ", \"collectionId\": \"" + UUID.randomUUID() + "\"}")))
                .andExpect(status().isNotFound());
        mvc.perform(admin(json(post("/api/v1/admin/photos/move"),
                "{\"photoIds\": [], \"collectionId\": \"" + source.id() + "\"}")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void savesTheCaptionAndShowsItPublicly() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        UUID photo = addPhoto(collection.id(), 0);

        mvc.perform(admin(json(put("/api/v1/admin/photos/" + photo + "/caption"), "{\"caption\": \"  Low tide at dawn  \"}")))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/collections/coast/photos"))
                .andExpect(jsonPath("$[0].caption").value("Low tide at dawn"))
                .andExpect(jsonPath("$[0].dominantColor").value("#336699"))
                .andExpect(jsonPath("$[0].tags").doesNotExist());

        mvc.perform(admin(json(put("/api/v1/admin/photos/" + photo + "/caption"), "{\"caption\": \"   \"}")));
        mvc.perform(admin(get(photos(collection))))
                .andExpect(jsonPath("$[0].caption").value((Object) null))
                .andExpect(jsonPath("$[0].originalWidth").value(4032))
                .andExpect(jsonPath("$[0].originalFilename").value("IMG_0001.png"));
    }

    @Test
    void uploadStoresEverySizeAndTheColour() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        MockMultipartFile file = new MockMultipartFile("file", "Beach day.jpg", "image/jpeg",
                TestImages.jpeg(3000, 2000, new Color(0x20, 0x40, 0x60)));

        mvc.perform(admin(multipart(photos(collection)).file(file)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.width").value(3000))
                .andExpect(jsonPath("$.height").value(2000));

        verify(storage, times(6)).put(anyString(), anyString(), any());
        verify(storage).put(org.mockito.ArgumentMatchers.endsWith("/original/Beach-day.jpg"), eq("image/jpeg"), any());
        Map<String, String> sizes = jdbc.sql("SELECT variant::text AS kind, width || 'x' || height AS size FROM photo_variants")
                .query((resultSet, rowNumber) -> Map.entry(resultSet.getString("kind"), resultSet.getString("size"))).list()
                .stream().collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
        assertThat(sizes).containsExactlyInAnyOrderEntriesOf(Map.of(
                "ORIGINAL", "3000x2000", "DOWNLOAD", "3000x2000", "DISPLAY", "2048x1365",
                "GRID", "1200x800", "GRID_SMALL", "600x400", "THUMBNAIL", "480x320"));
        mvc.perform(admin(get(photos(collection))))
                .andExpect(jsonPath("$[0].dominantColor").value(org.hamcrest.Matchers.matchesPattern("#[0-9a-f]{6}")));
    }

    @Test
    void uploadDeletesTheStoredFilesWhenTheRowsCannotBeWritten() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        // The collection is deleted while the files are being stored, so the rows can't be written.
        doAnswer(invocation -> jdbc.sql("DELETE FROM collections WHERE id = :id").param("id", collection.id()).update())
                .when(storage).put(anyString(), anyString(), any());
        MockMultipartFile file = new MockMultipartFile("file", "beach.jpg", "image/jpeg", TestImages.jpeg(800, 600, Color.GRAY));

        mvc.perform(admin(multipart(photos(collection)).file(file))).andExpect(status().isNotFound());

        ArgumentCaptor<List<String>> deleted = ArgumentCaptor.captor();
        verify(storage).delete(deleted.capture());
        assertThat(deleted.getValue()).hasSize(6).allMatch(key -> key.startsWith("photos/"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM photos").query(Integer.class).single()).isZero();
    }

    @Test
    void uploadRefusesWebpWithAClearMessage() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        MockMultipartFile file = new MockMultipartFile("file", "photo.webp", "image/webp", "RIFF....WEBP".getBytes());

        mvc.perform(admin(multipart(photos(collection)).file(file)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Only JPEG and PNG images are supported."));
        verify(storage, times(0)).put(anyString(), anyString(), any());
    }

    @Test
    void uploadRejectsAFileThatIsNotAnImage() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        MockMultipartFile file = new MockMultipartFile("file", "fake.jpg", "image/jpeg", "not an image".getBytes());

        mvc.perform(admin(multipart(photos(collection)).file(file))).andExpect(status().isBadRequest());
        verify(storage, times(0)).put(anyString(), anyString(), any());
    }

    @Test
    void tagsAndTheOldAllPhotosEndpointsAreGone() throws Exception {
        mvc.perform(get("/api/v1/tags")).andExpect(status().isNotFound());
        mvc.perform(admin(get("/api/v1/admin/tags"))).andExpect(status().isNotFound());
        mvc.perform(admin(get("/api/v1/admin/photos"))).andExpect(status().isNotFound());
        assertThat(jdbc.sql("SELECT to_regclass('tags') IS NULL AND to_regclass('photo_tags') IS NULL").query(Boolean.class).single())
                .isTrue();
    }

    private Map<UUID, Integer> sortOrders(Created collection) {
        return jdbc.sql("SELECT id, sort_order FROM photos WHERE collection_id = :id").param("id", collection.id())
                .query((resultSet, rowNumber) -> Map.entry(resultSet.getObject("id", UUID.class), resultSet.getInt("sort_order")))
                .list().stream().collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    private static String photos(Created collection) {
        return "/api/v1/admin/collections/" + collection.id() + "/photos";
    }

    private static String order(Created collection) {
        return photos(collection) + "/order";
    }

    private static String ids(UUID... ids) {
        return "{\"photoIds\": " + idArray(ids) + "}";
    }

    private static String idArray(UUID... ids) {
        return List.of(ids).stream().map(id -> "\"" + id + "\"").collect(Collectors.joining(", ", "[", "]"));
    }
}
