package uk.stevelab.api.collections;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import uk.stevelab.api.media.MediaStorageService;

@Service
public class CollectionService {
    private final JdbcClient jdbcClient;
    private final PasswordEncoder passwordEncoder;
    private final PinAttemptLimiter pinAttemptLimiter;
    private final MediaStorageService mediaStorageService;

    public CollectionService(JdbcClient jdbcClient, PasswordEncoder passwordEncoder, PinAttemptLimiter pinAttemptLimiter,
            MediaStorageService mediaStorageService) {
        this.jdbcClient = jdbcClient;
        this.passwordEncoder = passwordEncoder;
        this.pinAttemptLimiter = pinAttemptLimiter;
        this.mediaStorageService = mediaStorageService;
    }

    public List<CollectionResponse> list() {
        return jdbcClient.sql("""
                  SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                       (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                       c.is_homepage,
                      c.published_at, c.created_at, c.updated_at
                  FROM collections c ORDER BY c.created_at DESC
                """).query(this::mapCollection).list();
    }

    public void requireExists(UUID id) {
        get(id);
    }

    public CollectionResponse getBySlug(String slug) {
        return jdbcClient.sql("""
                  SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                      (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                      c.is_homepage,
                      c.published_at, c.created_at, c.updated_at
                  FROM collections c WHERE c.slug = :slug
                """).param("slug", slug).query(this::mapCollection).optional()
                .orElseThrow(() -> new CollectionNotFoundException(slug));
    }

    public UUID requireAccessibleCollectionId(String slug, String accessToken) {
        AccessDetails collection = findAccessDetails(slug);
        if (collection.visibility() != CollectionVisibility.PRIVATE) {
            return collection.id();
        }
        if (accessToken == null || accessToken.isBlank()) {
            throw new CollectionAccessDeniedException();
        }
        Integer sessions = jdbcClient.sql("""
                SELECT COUNT(*) FROM collection_access_sessions
                WHERE collection_id = :collectionId AND token_hash = :tokenHash AND expires_at > CURRENT_TIMESTAMP
                """).param("collectionId", collection.id()).param("tokenHash", sha256(accessToken)).query(Integer.class).single();
        if (sessions == 0) {
            throw new CollectionAccessDeniedException();
        }
        return collection.id();
    }

        public List<CollectionResponse> listPublic() {
         return jdbcClient.sql("""
              SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                  (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                  c.is_homepage, c.published_at, c.created_at, c.updated_at
              FROM collections c
              WHERE c.visibility = CAST('PUBLIC' AS collection_visibility)
              ORDER BY c.published_at DESC NULLS LAST, c.created_at DESC
              """).query(this::mapCollection).list();
        }

        public CollectionResponse getHomepage() {
         return jdbcClient.sql("""
              SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                  (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                  c.is_homepage, c.published_at, c.created_at, c.updated_at
              FROM collections c
              WHERE c.is_homepage = TRUE AND c.visibility = CAST('PUBLIC' AS collection_visibility)
              """).query(this::mapCollection).optional().orElse(null);
        }

    @Transactional
    public CollectionAccessResponse verifyAccessPin(String slug, String pin, String clientIp) {
        if (pinAttemptLimiter.isLimited(slug, clientIp)) {
            throw new TooManyPinAttemptsException();
        }
        AccessDetails collection = findAccessDetails(slug);
        if (collection.visibility() != CollectionVisibility.PRIVATE || !passwordEncoder.matches(pin, collection.pinHash())) {
            pinAttemptLimiter.recordFailure(slug, clientIp);
            throw new InvalidCollectionPinException();
        }
        pinAttemptLimiter.clear(slug, clientIp);
        OffsetDateTime expiresAt = OffsetDateTime.now().plusHours(12);
        String token = newAccessToken();
        jdbcClient.sql("DELETE FROM collection_access_sessions WHERE expires_at < CURRENT_TIMESTAMP").update();
        jdbcClient.sql("""
                INSERT INTO collection_access_sessions (collection_id, token_hash, expires_at)
                VALUES (:collectionId, :tokenHash, :expiresAt)
                """)
                .param("collectionId", collection.id())
                .param("tokenHash", sha256(token))
                .param("expiresAt", expiresAt)
                .update();
        return new CollectionAccessResponse(token, expiresAt);
    }

    @Transactional
    public CollectionResponse create(CollectionRequest request) {
        validatePrivateCollection(request, null);
        UUID id = UUID.randomUUID();
        String pinHash = pinHash(request.accessPin());
        clearHomepageIfRequested(request.homepage() && request.visibility() == CollectionVisibility.PUBLIC);
        jdbcClient.sql("""
                INSERT INTO collections (id, slug, title, description, visibility, access_pin_hash, is_homepage, published_at)
                VALUES (:id, :slug, :title, :description, CAST(:visibility AS collection_visibility), :accessPinHash, :homepage, :publishedAt)
                """)
                .param("id", id)
                .param("slug", request.slug())
                .param("title", request.title())
                .param("description", request.description())
                .param("visibility", request.visibility().name())
                .param("accessPinHash", pinHash)
                .param("homepage", request.homepage() && request.visibility() == CollectionVisibility.PUBLIC)
                .param("publishedAt", request.visibility() == CollectionVisibility.PRIVATE ? null : OffsetDateTime.now())
                .update();
        return get(id);
    }

    @Transactional
    public CollectionResponse update(UUID id, CollectionRequest request) {
        CollectionResponse existing = get(id);
        validatePrivateCollection(request, existing);
        if (existing.homepage() && request.visibility() != CollectionVisibility.PUBLIC) {
            throw new IllegalArgumentException("The homepage collection must remain public. Set another public collection as homepage first.");
        }
        String pinHash = request.accessPin() == null ? null : pinHash(request.accessPin());
        boolean homepage = existing.homepage() || (request.homepage() && request.visibility() == CollectionVisibility.PUBLIC);
        clearHomepageIfRequested(homepage && !existing.homepage());
        int updated = jdbcClient.sql("""
                UPDATE collections
                SET slug = :slug, title = :title, description = :description,
                    visibility = CAST(:visibility AS collection_visibility),
                    is_homepage = :homepage,
                    access_pin_hash = CASE WHEN :visibility = 'PRIVATE' THEN COALESCE(:accessPinHash, access_pin_hash) ELSE NULL END,
                    published_at = CASE WHEN :visibility = 'PRIVATE' THEN NULL ELSE COALESCE(published_at, CURRENT_TIMESTAMP) END,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
                """)
                .param("id", id)
                .param("slug", request.slug())
                .param("title", request.title())
                .param("description", request.description())
                .param("visibility", request.visibility().name())
                .param("accessPinHash", pinHash)
                .param("homepage", homepage)
                .update();
        if (updated == 0) {
            throw new CollectionNotFoundException(id);
        }
        return get(id);
    }

    private void clearHomepageIfRequested(boolean homepageRequested) {
        if (homepageRequested) {
            jdbcClient.sql("UPDATE collections SET is_homepage = FALSE WHERE is_homepage = TRUE").update();
        }
    }

    @Transactional
    public void delete(UUID id) {
        if (get(id).homepage()) {
            throw new IllegalArgumentException("The homepage collection cannot be deleted. Set another public collection as homepage first.");
        }
        List<String> objectKeys = jdbcClient.sql("""
                SELECT v.object_key FROM photo_variants v
                JOIN photos p ON p.id = v.photo_id
                WHERE p.collection_id = :id
                """).param("id", id).query(String.class).list();
        int deleted = jdbcClient.sql("DELETE FROM collections WHERE id = :id").param("id", id).update();
        if (deleted == 0) {
            throw new CollectionNotFoundException(id);
        }
        mediaStorageService.deleteAfterCommit(objectKeys);
    }

    private CollectionResponse get(UUID id) {
        return jdbcClient.sql("""
                  SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                      (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                      c.is_homepage,
                      c.published_at, c.created_at, c.updated_at
                  FROM collections c WHERE c.id = :id
                """).param("id", id).query(this::mapCollection).optional()
                .orElseThrow(() -> new CollectionNotFoundException(id));
    }

    private CollectionResponse mapCollection(ResultSet resultSet, int rowNumber) throws SQLException {
        return new CollectionResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("slug"),
                resultSet.getString("title"),
                resultSet.getString("description"),
                CollectionVisibility.valueOf(resultSet.getString("visibility")),
                resultSet.getString("access_pin_hash") != null,
                resultSet.getInt("photo_count"),
                resultSet.getBoolean("is_homepage"),
                resultSet.getObject("published_at", OffsetDateTime.class),
                resultSet.getObject("created_at", OffsetDateTime.class),
                resultSet.getObject("updated_at", OffsetDateTime.class));
    }

    private void validatePrivateCollection(CollectionRequest request, CollectionResponse existing) {
        if (request.visibility() == CollectionVisibility.PRIVATE && request.accessPin() == null
                && (existing == null || !existing.passwordProtected())) {
            throw new IllegalArgumentException("Private collections require an access PIN.");
        }
    }

    private String pinHash(String accessPin) {
        return accessPin == null ? null : passwordEncoder.encode(accessPin);
    }

    private AccessDetails findAccessDetails(String slug) {
        return jdbcClient.sql("""
                SELECT id, visibility, access_pin_hash FROM collections WHERE slug = :slug
                """).param("slug", slug).query((resultSet, rowNumber) -> new AccessDetails(
                resultSet.getObject("id", UUID.class),
                CollectionVisibility.valueOf(resultSet.getString("visibility")),
                resultSet.getString("access_pin_hash"))).optional()
                .orElseThrow(() -> new CollectionNotFoundException(slug));
    }

    private String newAccessToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available.", exception);
        }
    }

    private record AccessDetails(UUID id, CollectionVisibility visibility, String pinHash) {
    }
}