package uk.stevelab.api.collections;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import uk.stevelab.api.media.MediaStorageService;
import uk.stevelab.api.RequestValidationException;

@Service
public class CollectionService {
    private static final int MAX_SLUG_ATTEMPTS = 5;

    /** Every collection query selects these columns; the cover is the chosen photo, else the first by sort order. */
    private static final String SELECT_COLLECTION = """
            SELECT c.id, c.slug, c.title, c.description, c.visibility, c.access_pin_hash,
                   (SELECT COUNT(*) FROM photos p WHERE p.collection_id = c.id) AS photo_count,
                   c.is_homepage, c.allow_downloads, c.published_at, c.created_at, c.updated_at,
                   cover.id AS cover_id, cover.width AS cover_width, cover.height AS cover_height,
                   cover.dominant_color AS cover_color
            FROM collections c
            LEFT JOIN LATERAL (
                SELECT p.id, p.dominant_color, v.width, v.height
                FROM photos p
                JOIN photo_variants v ON v.photo_id = p.id AND v.variant = CAST('DISPLAY' AS photo_variant_kind)
                WHERE p.collection_id = c.id
                ORDER BY CASE WHEN p.id = c.cover_photo_id THEN 0 ELSE 1 END, p.sort_order, p.created_at
                LIMIT 1
            ) cover ON TRUE
            """;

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

    public List<AdminCollectionResponse> list() {
        return jdbcClient.sql(SELECT_COLLECTION + " ORDER BY c.created_at DESC").query(this::mapRow).list()
                .stream().map(CollectionRow::toAdmin).toList();
    }

    public AdminCollectionResponse getAdmin(UUID id) {
        return findById(id).toAdmin();
    }

    public void requireExists(UUID id) {
        findById(id);
    }

    /** Public collections only, newest published first. The homepage collection is the one with homepage = true. */
    public List<PublicCollectionResponse> listPublic() {
        return jdbcClient.sql(SELECT_COLLECTION + """
                 WHERE c.visibility = CAST('PUBLIC' AS collection_visibility)
                 ORDER BY c.published_at DESC NULLS LAST, c.created_at DESC
                """).query(this::mapRow).list().stream().map(CollectionRow::toPublic).toList();
    }

    /** A private collection shows only its title until the visitor has a valid PIN session. */
    public PublicCollectionView getPublic(String slug, String accessToken) {
        CollectionRow row = jdbcClient.sql(SELECT_COLLECTION + " WHERE c.slug = :slug").param("slug", slug)
                .query(this::mapRow).optional().orElseThrow(() -> new CollectionNotFoundException(slug));
        if (row.visibility() == CollectionVisibility.PRIVATE && !hasValidSession(row.id(), accessToken)) {
            return new LockedCollectionResponse(row.title());
        }
        return row.toPublic();
    }

    public UUID requireAccessibleCollectionId(String slug, String accessToken) {
        return requireAccessibleCollection(slug, accessToken).id();
    }

    /** The collection's id and visibility, once the visitor's access is checked. */
    public AccessibleCollection requireAccessibleCollection(String slug, String accessToken) {
        AccessDetails collection = requireAccess(findAccessDetails(slug), accessToken);
        return new AccessibleCollection(collection.id(), collection.visibility());
    }

    /** Like requireAccessibleCollectionId, and the collection must also allow downloads. */
    public UUID requireDownloadableCollectionId(String slug, String accessToken) {
        AccessDetails collection = requireAccess(findAccessDetails(slug), accessToken);
        if (!collection.allowDownloads()) {
            throw new DownloadsNotAllowedException();
        }
        return collection.id();
    }

    private AccessDetails requireAccess(AccessDetails collection, String accessToken) {
        if (collection.visibility() == CollectionVisibility.PRIVATE && !hasValidSession(collection.id(), accessToken)) {
            throw new CollectionAccessDeniedException();
        }
        return collection;
    }

    private boolean hasValidSession(UUID collectionId, String accessToken) {
        if (accessToken == null || accessToken.isBlank()) return false;
        Integer sessions = jdbcClient.sql("""
                SELECT COUNT(*) FROM collection_access_sessions
                WHERE collection_id = :collectionId AND token_hash = :tokenHash AND expires_at > CURRENT_TIMESTAMP
                """).param("collectionId", collectionId).param("tokenHash", sha256(accessToken)).query(Integer.class).single();
        return sessions > 0;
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
    public AdminCollectionResponse create(CollectionRequest request) {
        validatePrivateCollection(request, null);
        UUID id = UUID.randomUUID();
        boolean homepage = Boolean.TRUE.equals(request.homepage()) && request.visibility() == CollectionVisibility.PUBLIC;
        clearHomepageIfRequested(homepage);
        String pinHash = pinHash(request.accessPin());
        if (request.slug() != null) {
            if (!insert(id, request.slug(), request, pinHash, homepage)) {
                throw new RequestValidationException("That web address is already used by another collection.");
            }
            return getAdmin(id);
        }
        // Pick a free slug, then insert with ON CONFLICT DO NOTHING (a failed INSERT would abort the transaction).
        // Losing a race to a concurrent create just means trying the next free slug.
        String base = SlugGenerator.fromTitle(request.title());
        for (int attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
            if (insert(id, SlugGenerator.firstFree(base, takenSlugs(base)), request, pinHash, homepage)) {
                return getAdmin(id);
            }
        }
        throw new IllegalStateException("Could not find a free web address for this collection.");
    }

    /** Returns false, inserting nothing, when the slug is taken. */
    private boolean insert(UUID id, String slug, CollectionRequest request, String pinHash, boolean homepage) {
        return jdbcClient.sql("""
                INSERT INTO collections (id, slug, title, description, visibility, access_pin_hash, is_homepage,
                                         allow_downloads, published_at)
                VALUES (:id, :slug, :title, :description, CAST(:visibility AS collection_visibility), :accessPinHash, :homepage,
                        :allowDownloads, :publishedAt)
                ON CONFLICT (slug) DO NOTHING
                """)
                .param("id", id)
                .param("slug", slug)
                .param("title", request.title())
                .param("description", request.description())
                .param("visibility", request.visibility().name())
                .param("accessPinHash", pinHash)
                .param("homepage", homepage)
                .param("allowDownloads", Boolean.TRUE.equals(request.allowDownloads()))
                .param("publishedAt", request.visibility() == CollectionVisibility.PUBLIC ? OffsetDateTime.now() : null)
                .update() == 1;
    }

    private HashSet<String> takenSlugs(String base) {
        // Slugs are only [a-z0-9-], so the base contains no LIKE wildcards.
        return new HashSet<>(jdbcClient.sql("SELECT slug FROM collections WHERE slug = :base OR slug LIKE :prefix")
                .param("base", base).param("prefix", base + "-%").query(String.class).list());
    }

    @Transactional
    public AdminCollectionResponse update(UUID id, CollectionRequest request) {
        CollectionRow existing = findById(id);
        validatePrivateCollection(request, existing);
        if (existing.homepage() && request.visibility() != CollectionVisibility.PUBLIC) {
            throw new RequestValidationException("The homepage collection must remain public. Set another public collection as homepage first.");
        }
        String pinHash = request.accessPin() == null ? null : pinHash(request.accessPin());
        boolean homepage = existing.homepage() || (Boolean.TRUE.equals(request.homepage()) && request.visibility() == CollectionVisibility.PUBLIC);
        clearHomepageIfRequested(homepage && !existing.homepage());
        try {
            int updated = jdbcClient.sql("""
                    UPDATE collections
                    SET slug = COALESCE(CAST(:slug AS VARCHAR), slug), title = :title, description = :description,
                        visibility = CAST(:visibility AS collection_visibility),
                        is_homepage = :homepage,
                        allow_downloads = COALESCE(CAST(:allowDownloads AS BOOLEAN), allow_downloads),
                        access_pin_hash = CASE WHEN :visibility = 'PRIVATE' THEN COALESCE(:accessPinHash, access_pin_hash) ELSE NULL END,
                        published_at = CASE WHEN :visibility = 'PUBLIC' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE NULL END,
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
                    .param("allowDownloads", request.allowDownloads())
                    .update();
            if (updated == 0) {
                throw new CollectionNotFoundException(id);
            }
        } catch (DuplicateKeyException exception) {
            throw new RequestValidationException("That web address is already used by another collection.");
        }
        // A new PIN, or no longer being private, ends every session unlocked so far: visitors must enter the new PIN.
        if (pinHash != null || request.visibility() != CollectionVisibility.PRIVATE) {
            jdbcClient.sql("DELETE FROM collection_access_sessions WHERE collection_id = :id").param("id", id).update();
        }
        return getAdmin(id);
    }

    /** Sets the cover photo, which must belong to the collection. A null photo clears the choice. */
    @Transactional
    public AdminCollectionResponse setCover(UUID id, UUID photoId) {
        findById(id);
        int updated = jdbcClient.sql("""
                UPDATE collections SET cover_photo_id = :photoId, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
                  AND (CAST(:photoId AS UUID) IS NULL
                       OR EXISTS (SELECT 1 FROM photos WHERE id = :photoId AND collection_id = :id))
                """).param("id", id).param("photoId", photoId).update();
        if (updated == 0) {
            throw new RequestValidationException("That photo is not in this collection.");
        }
        return getAdmin(id);
    }

    private void clearHomepageIfRequested(boolean homepageRequested) {
        if (homepageRequested) {
            jdbcClient.sql("UPDATE collections SET is_homepage = FALSE WHERE is_homepage = TRUE").update();
        }
    }

    @Transactional
    public void delete(UUID id) {
        if (findById(id).homepage()) {
            throw new RequestValidationException("The homepage collection cannot be deleted. Set another public collection as homepage first.");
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

    private CollectionRow findById(UUID id) {
        return jdbcClient.sql(SELECT_COLLECTION + " WHERE c.id = :id").param("id", id).query(this::mapRow).optional()
                .orElseThrow(() -> new CollectionNotFoundException(id));
    }

    private CollectionRow mapRow(ResultSet resultSet, int rowNumber) throws SQLException {
        UUID coverId = resultSet.getObject("cover_id", UUID.class);
        CoverPhoto cover = coverId == null ? null : new CoverPhoto(coverId, resultSet.getInt("cover_width"),
                resultSet.getInt("cover_height"), resultSet.getString("cover_color"));
        return new CollectionRow(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("slug"),
                resultSet.getString("title"),
                resultSet.getString("description"),
                CollectionVisibility.valueOf(resultSet.getString("visibility")),
                resultSet.getString("access_pin_hash") != null,
                resultSet.getInt("photo_count"),
                resultSet.getBoolean("is_homepage"),
                resultSet.getBoolean("allow_downloads"),
                cover,
                resultSet.getObject("published_at", OffsetDateTime.class),
                resultSet.getObject("created_at", OffsetDateTime.class),
                resultSet.getObject("updated_at", OffsetDateTime.class));
    }

    private void validatePrivateCollection(CollectionRequest request, CollectionRow existing) {
        if (request.visibility() == CollectionVisibility.PRIVATE && request.accessPin() == null
                && (existing == null || !existing.passwordProtected())) {
            throw new RequestValidationException("Private collections require an access PIN.");
        }
    }

    private String pinHash(String accessPin) {
        return accessPin == null ? null : passwordEncoder.encode(accessPin);
    }

    private AccessDetails findAccessDetails(String slug) {
        return jdbcClient.sql("""
                SELECT id, visibility, access_pin_hash, allow_downloads FROM collections WHERE slug = :slug
                """).param("slug", slug).query((resultSet, rowNumber) -> new AccessDetails(
                resultSet.getObject("id", UUID.class),
                CollectionVisibility.valueOf(resultSet.getString("visibility")),
                resultSet.getString("access_pin_hash"),
                resultSet.getBoolean("allow_downloads"))).optional()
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

    public record AccessibleCollection(UUID id, CollectionVisibility visibility) {
    }

    private record AccessDetails(UUID id, CollectionVisibility visibility, String pinHash, boolean allowDownloads) {
    }

    private record CollectionRow(UUID id, String slug, String title, String description, CollectionVisibility visibility,
            boolean passwordProtected, int photoCount, boolean homepage, boolean allowDownloads, CoverPhoto cover,
            OffsetDateTime publishedAt, OffsetDateTime createdAt, OffsetDateTime updatedAt) {

        AdminCollectionResponse toAdmin() {
            return new AdminCollectionResponse(id, slug, title, description, visibility, passwordProtected, photoCount,
                    homepage, allowDownloads, cover, publishedAt, createdAt, updatedAt);
        }

        PublicCollectionResponse toPublic() {
            return new PublicCollectionResponse(slug, title, description, visibility, photoCount, homepage, allowDownloads, cover);
        }
    }
}
