package uk.stevelab.api.media;

import java.sql.ResultSet;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import uk.stevelab.api.collections.CollectionNotFoundException;
import uk.stevelab.api.RequestValidationException;

@Service
public class AdminPhotoService {
    private final JdbcClient jdbcClient;
    private final MediaStorageService mediaStorageService;

    public AdminPhotoService(JdbcClient jdbcClient, MediaStorageService mediaStorageService) {
        this.jdbcClient = jdbcClient;
        this.mediaStorageService = mediaStorageService;
    }

    /** One collection's photos in display order, for the collection editor. */
    public List<AdminCollectionPhotoResponse> listForCollection(UUID collectionId) {
        requireCollection(collectionId, false);
        return jdbcClient.sql("""
                SELECT p.id, p.caption, p.dominant_color, p.sort_order, p.created_at,
                       d.width, d.height, o.width AS original_width, o.height AS original_height, o.original_filename
                FROM photos p
                JOIN photo_variants d ON d.photo_id = p.id AND d.variant = CAST('DISPLAY' AS photo_variant_kind)
                JOIN photo_variants o ON o.photo_id = p.id AND o.variant = CAST('ORIGINAL' AS photo_variant_kind)
                WHERE p.collection_id = :collectionId
                ORDER BY p.sort_order, p.created_at
                """).param("collectionId", collectionId).query((resultSet, rowNumber) -> new AdminCollectionPhotoResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("caption"),
                resultSet.getInt("width"),
                resultSet.getInt("height"),
                resultSet.getInt("original_width"),
                resultSet.getInt("original_height"),
                resultSet.getString("original_filename"),
                resultSet.getString("dominant_color"),
                resultSet.getInt("sort_order"),
                resultSet.getObject("created_at", OffsetDateTime.class))).list();
    }

    @Transactional
    public void updateCaption(UUID id, String caption) {
        int updated = jdbcClient.sql("UPDATE photos SET caption = :caption, updated_at = CURRENT_TIMESTAMP WHERE id = :id")
                .param("id", id).param("caption", blankToNull(caption)).update();
        if (updated == 0) throw new PhotoNotFoundException(id);
    }

    /**
     * Rewrites sort_order to match photoIds, which must list every photo in the collection exactly once.
     * A list that no longer matches (a photo was added, moved or deleted meanwhile) is rejected with a conflict.
     */
    @Transactional
    public void reorder(UUID collectionId, List<UUID> photoIds) {
        requireCollection(collectionId, true);
        Set<UUID> requested = new HashSet<>(photoIds);
        if (requested.size() != photoIds.size()) {
            throw new RequestValidationException("Each photo can appear only once in the order.");
        }
        Set<UUID> current = new HashSet<>(jdbcClient.sql("SELECT id FROM photos WHERE collection_id = :collectionId")
                .param("collectionId", collectionId).query(UUID.class).list());
        if (!current.equals(requested)) {
            throw new PhotoOrderConflictException();
        }
        if (photoIds.isEmpty()) return;
        List<Object[]> positions = new ArrayList<>();
        for (int index = 0; index < photoIds.size(); index++) {
            positions.add(new Object[] { photoIds.get(index), index });
        }
        jdbcClient.sql("""
                UPDATE photos p SET sort_order = positions.sort_order, updated_at = CURRENT_TIMESTAMP
                FROM (VALUES :positions) AS positions(id, sort_order)
                WHERE p.id = positions.id
                """).param("positions", positions).update();
    }

    /**
     * Moves photos to the end of another collection, in the order given. A photo that was a collection's
     * chosen cover stops being its cover. Photos already in the target are left where they are.
     */
    @Transactional
    public void move(List<UUID> photoIds, UUID targetCollectionId) {
        requireCollection(targetCollectionId, true);
        List<UUID> ids = new ArrayList<>(new LinkedHashSet<>(photoIds));
        Map<UUID, UUID> collectionByPhoto = new LinkedHashMap<>();
        jdbcClient.sql("SELECT id, collection_id FROM photos WHERE id IN (:ids) FOR UPDATE")
                .param("ids", ids)
                .query((ResultSet resultSet) -> {
                    collectionByPhoto.put(resultSet.getObject("id", UUID.class), resultSet.getObject("collection_id", UUID.class));
                });
        for (UUID id : ids) {
            if (!collectionByPhoto.containsKey(id)) throw new PhotoNotFoundException(id);
        }
        List<UUID> moving = ids.stream().filter(id -> !collectionByPhoto.get(id).equals(targetCollectionId)).toList();
        if (moving.isEmpty()) return;

        int next = jdbcClient.sql("SELECT COALESCE(MAX(sort_order) + 1, 0) FROM photos WHERE collection_id = :collectionId")
                .param("collectionId", targetCollectionId).query(Integer.class).single();
        jdbcClient.sql("UPDATE collections SET cover_photo_id = NULL WHERE cover_photo_id IN (:ids)")
                .param("ids", moving).update();
        for (UUID id : moving) {
            jdbcClient.sql("""
                    UPDATE photos SET collection_id = :collectionId, sort_order = :sortOrder, updated_at = CURRENT_TIMESTAMP
                    WHERE id = :id
                    """).param("id", id).param("collectionId", targetCollectionId).param("sortOrder", next++).update();
        }
    }

    /** Any collection's photo. Only the admin's own browser may cache it. */
    public StoredImage findImage(UUID id, PhotoVariantKind variant) {
        return jdbcClient.sql("""
                SELECT v.object_key, v.content_type FROM photo_variants v
                WHERE v.photo_id = :id AND v.variant = CAST(:variant AS photo_variant_kind)
                """).param("id", id).param("variant", variant.name()).query((resultSet, rowNumber) -> new StoredImage(
                id, variant, resultSet.getString("object_key"), resultSet.getString("content_type"), true, false)).optional()
                .orElseThrow(() -> new PhotoNotFoundException(id));
    }

    public byte[] bytes(StoredImage image) {
        return mediaStorageService.get(image.objectKey());
    }

    @Transactional
    public void delete(UUID id) {
        List<String> objectKeys = jdbcClient.sql("SELECT object_key FROM photo_variants WHERE photo_id = :id")
                .param("id", id).query(String.class).list();
        int deleted = jdbcClient.sql("DELETE FROM photos WHERE id = :id").param("id", id).update();
        if (deleted == 0) throw new PhotoNotFoundException(id);
        mediaStorageService.deleteAfterCommit(objectKeys);
    }

    /** lock: hold the collection row until commit, so uploads, reorders and moves into it don't interleave. */
    private void requireCollection(UUID collectionId, boolean lock) {
        boolean exists = jdbcClient.sql("SELECT id FROM collections WHERE id = :id" + (lock ? " FOR UPDATE" : ""))
                .param("id", collectionId).query(UUID.class).optional().isPresent();
        if (!exists) throw new CollectionNotFoundException(collectionId);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
