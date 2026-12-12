package uk.stevelab.api;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.postgresql.PostgreSQLContainer;

import uk.stevelab.api.collections.AccessCookies;
import uk.stevelab.api.media.MediaStorageService;
import uk.stevelab.api.media.PhotoVariantKind;

/**
 * Runs the whole app against a real Postgres (one container for every test class, so the Spring context is
 * shared). Object storage is a mock: get() returns STORED_BYTES for any key.
 */
@SpringBootTest(properties = {
        "app.admin.username=admin", "app.admin.password=admin",
        "app.storage.access-key=test", "app.storage.secret-key=test" })
@AutoConfigureMockMvc
public abstract class IntegrationTest {
    protected static final byte[] STORED_BYTES = "stored-image-bytes".getBytes(StandardCharsets.UTF_8);
    protected static final String PIN = "2468";

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    static {
        POSTGRES.start();
    }

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JdbcClient jdbc;

    @MockitoBean
    protected MediaStorageService storage;

    @BeforeEach
    void resetDatabase() {
        jdbc.sql("TRUNCATE collections, photos, photo_variants, collection_access_sessions, admin_password CASCADE").update();
        when(storage.get(anyString())).thenReturn(STORED_BYTES);
    }

    /** HTTP Basic with the admin credentials set in @SpringBootTest above. */
    protected static <B extends AbstractMockHttpServletRequestBuilder<B>> B admin(B request) {
        String credentials = Base64.getEncoder().encodeToString("admin:admin".getBytes(StandardCharsets.UTF_8));
        return request.header(HttpHeaders.AUTHORIZATION, "Basic " + credentials);
    }

    protected static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    /** Creates a collection through the admin API and returns its id and slug. */
    protected Created createCollection(String body) throws Exception {
        String response = mvc.perform(admin(json(post("/api/v1/admin/collections"), body)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Created(UUID.fromString(JsonPath.read(response, "$.id")), JsonPath.read(response, "$.slug"));
    }

    protected Created createCollection(String title, String visibility, boolean allowDownloads) throws Exception {
        String pin = visibility.equals("PRIVATE") ? ", \"accessPin\": \"" + PIN + "\"" : "";
        return createCollection("""
                {"title": "%s", "visibility": "%s", "allowDownloads": %s%s}
                """.formatted(title, visibility, allowDownloads, pin));
    }

    /** Inserts a photo row with every variant, as an upload would. Variant sizes are those of a 4:3 photo. */
    protected UUID addPhoto(UUID collectionId, int sortOrder) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO photos (id, collection_id, sort_order, dominant_color) VALUES (:id, :collectionId, :sortOrder, '#336699')")
                .param("id", id).param("collectionId", collectionId).param("sortOrder", sortOrder).update();
        for (PhotoVariantKind kind : PhotoVariantKind.values()) {
            jdbc.sql("""
                    INSERT INTO photo_variants (photo_id, variant, object_key, original_filename, content_type, size_bytes, width, height)
                    VALUES (:photoId, CAST(:variant AS photo_variant_kind), :objectKey, 'IMG_0001.png', 'image/jpeg', 1, :width, :height)
                    """).param("photoId", id).param("variant", kind.name()).param("objectKey", "photos/" + id + "/" + kind)
                    .param("width", kind == PhotoVariantKind.ORIGINAL ? 4032 : 2048)
                    .param("height", kind == PhotoVariantKind.ORIGINAL ? 3024 : 1536).update();
        }
        return id;
    }

    /** Enters the PIN through the public API and returns the session cookie the web app would set. */
    protected Cookie unlock(String slug) throws Exception {
        String response = mvc.perform(json(post("/api/v1/collections/" + slug + "/access"), "{\"pin\": \"" + PIN + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Cookie(AccessCookies.cookieName(slug), JsonPath.read(response, "$.token"));
    }

    /** A session that expired an hour ago. */
    protected Cookie expiredSession(Created collection) throws Exception {
        String token = "expired-token-" + UUID.randomUUID();
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        jdbc.sql("""
                INSERT INTO collection_access_sessions (collection_id, token_hash, expires_at) VALUES (:id, :hash, :expiresAt)
                """).param("id", collection.id()).param("hash", hash).param("expiresAt", OffsetDateTime.now().minusHours(1)).update();
        return new Cookie(AccessCookies.cookieName(collection.slug()), token);
    }

    protected record Created(UUID id, String slug) {
    }
}
