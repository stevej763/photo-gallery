package uk.stevelab.api.collections;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;

import uk.stevelab.api.IntegrationTest;

class CollectionApiTest extends IntegrationTest {
    @Test
    void generatesAUniqueSlugFromTheTitle() throws Exception {
        assertThat(createCollection("Summer in Skye", "PUBLIC", false).slug()).isEqualTo("summer-in-skye");
        assertThat(createCollection("Summer in Skye", "UNLISTED", false).slug()).isEqualTo("summer-in-skye-2");
        assertThat(createCollection("Summer in Skye!", "PUBLIC", false).slug()).isEqualTo("summer-in-skye-3");
        assertThat(createCollection("???", "PUBLIC", false).slug()).isEqualTo("collection");
    }

    @Test
    void keepsAnExplicitSlugAndRejectsOneAlreadyInUse() throws Exception {
        String body = """
                {"slug": "my-own", "title": "Anything", "visibility": "PUBLIC"}
                """;
        assertThat(createCollection(body).slug()).isEqualTo("my-own");
        mvc.perform(admin(json(post("/api/v1/admin/collections"), body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("That web address is already used by another collection."));
    }

    @Test
    void renamingKeepsTheSlugAndLeavingOutAllowDownloadsKeepsIt() throws Exception {
        Created collection = createCollection("Old title", "PUBLIC", true);

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "New title", "visibility": "PUBLIC"}
                """)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("old-title"))
                .andExpect(jsonPath("$.title").value("New title"))
                .andExpect(jsonPath("$.allowDownloads").value(true));

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "New title", "visibility": "PUBLIC", "allowDownloads": false}
                """)))
                .andExpect(jsonPath("$.allowDownloads").value(false));
    }

    @Test
    void aPrivateCollectionNeedsAPin() throws Exception {
        mvc.perform(admin(json(post("/api/v1/admin/collections"), """
                {"title": "Family", "visibility": "PRIVATE"}
                """)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminEndpointsNeedCredentials() throws Exception {
        mvc.perform(get("/api/v1/admin/collections")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/collections").header("Authorization", basic("admin", "wrong")))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/collections").header("Authorization", basic("someone", "admin")))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/collections").header("Authorization", basic("admin", "admin")))
                .andExpect(status().isOk());
    }

    private static String basic(String username, String password) {
        return "Basic " + java.util.Base64.getEncoder()
                .encodeToString((username + ":" + password).getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    @Test
    void aLockedPrivateCollectionShowsOnlyItsTitle() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", false);
        addPhoto(collection.id(), 0);

        mvc.perform(get("/api/v1/collections/" + collection.slug()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Smith family"))
                .andExpect(jsonPath("$.locked").value(true))
                .andExpect(jsonPath("$.description").doesNotExist())
                .andExpect(jsonPath("$.photoCount").doesNotExist())
                .andExpect(jsonPath("$.cover").doesNotExist());

        mvc.perform(get("/api/v1/collections/" + collection.slug()).cookie(expiredSession(collection)))
                .andExpect(jsonPath("$.locked").value(true));

        mvc.perform(get("/api/v1/collections/" + collection.slug()).cookie(unlock(collection.slug())))
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.visibility").value("PRIVATE"))
                .andExpect(jsonPath("$.photoCount").value(1));
    }

    @Test
    void theCoverIsTheChosenPhotoOrElseTheFirstBySortOrder() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        mvc.perform(get("/api/v1/collections/coast")).andExpect(jsonPath("$.cover").value((Object) null));

        UUID second = addPhoto(collection.id(), 1);
        UUID first = addPhoto(collection.id(), 0);
        mvc.perform(get("/api/v1/collections"))
                .andExpect(jsonPath("$[0].cover.id").value(first.toString()))
                .andExpect(jsonPath("$[0].cover.width").value(2048))
                .andExpect(jsonPath("$[0].cover.height").value(1536))
                .andExpect(jsonPath("$[0].cover.dominantColor").value("#336699"));

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id() + "/cover"), "{\"photoId\": \"" + second + "\"}")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cover.id").value(second.toString()));
        mvc.perform(get("/api/v1/collections")).andExpect(jsonPath("$[0].cover.id").value(second.toString()));

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id() + "/cover"), "{\"photoId\": null}")))
                .andExpect(jsonPath("$.cover.id").value(first.toString()));
    }

    @Test
    void theCoverMustBeInTheCollection() throws Exception {
        Created collection = createCollection("Coast", "PUBLIC", false);
        Created other = createCollection("Hills", "PUBLIC", false);
        UUID elsewhere = addPhoto(other.id(), 0);

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id() + "/cover"), "{\"photoId\": \"" + elsewhere + "\"}")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aNewPinEndsTheSessionsUnlockedWithTheOldOne() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", false);
        var session = unlock(collection.slug());
        Created other = createCollection("Jones family", "PRIVATE", false);
        var otherSession = unlock(other.slug());

        // Saving without a new PIN keeps sessions.
        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "Smith family", "visibility": "PRIVATE"}
                """))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/collections/" + collection.slug()).cookie(session))
                .andExpect(jsonPath("$.locked").value(false));

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "Smith family", "visibility": "PRIVATE", "accessPin": "975310"}
                """))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/collections/" + collection.slug()).cookie(session))
                .andExpect(jsonPath("$.locked").value(true));
        // Another collection's sessions are untouched.
        mvc.perform(get("/api/v1/collections/" + other.slug()).cookie(otherSession))
                .andExpect(jsonPath("$.locked").value(false));
    }

    @Test
    void leavingPrivateEndsTheSessions() throws Exception {
        Created collection = createCollection("Smith family", "PRIVATE", false);
        unlock(collection.slug());

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "Smith family", "visibility": "UNLISTED"}
                """))).andExpect(status().isOk());
        assertThat(jdbc.sql("SELECT COUNT(*) FROM collection_access_sessions").query(Integer.class).single()).isZero();
    }

    @Test
    void onlyAPublicCollectionHasAPublishedDate() throws Exception {
        Created collection = createCollection("Coast", "UNLISTED", false);
        mvc.perform(admin(get("/api/v1/admin/collections/" + collection.id())))
                .andExpect(jsonPath("$.publishedAt").value((Object) null));

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "Coast", "visibility": "PUBLIC"}
                """)))
                .andExpect(jsonPath("$.publishedAt").isNotEmpty());

        mvc.perform(admin(json(put("/api/v1/admin/collections/" + collection.id()), """
                {"title": "Coast", "visibility": "UNLISTED"}
                """)))
                .andExpect(jsonPath("$.publishedAt").value((Object) null));
    }

    @Test
    void listsOnlyPublicCollectionsAndFlagsTheHomepage() throws Exception {
        createCollection("Unlisted one", "UNLISTED", false);
        createCollection("Private one", "PRIVATE", false);
        createCollection("""
                {"title": "Featured", "visibility": "PUBLIC", "homepage": true}
                """);

        mvc.perform(get("/api/v1/collections"))
                .andExpect(jsonPath("$[*].slug", contains("featured")))
                .andExpect(jsonPath("$[0].homepage").value(true));
    }
}
