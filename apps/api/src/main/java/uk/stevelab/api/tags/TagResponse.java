package uk.stevelab.api.tags;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.UUID;

public record TagResponse(UUID id, String slug, String label, OffsetDateTime createdAt) {
    /**
     * Reads a nullable TagResponse from a ResultSet that exposes tag_id, tag_slug, tag_label,
     * tag_created_at columns (as produced by LEFT JOIN ... tags t). Returns null when tag_id is
     * absent (photo has no tags).
     */
    public static TagResponse fromResultSet(ResultSet rs) throws SQLException {
        String tagId = rs.getString("tag_id");
        if (tagId == null) return null;
        return new TagResponse(
                rs.getObject("tag_id", UUID.class),
                rs.getString("tag_slug"),
                rs.getString("tag_label"),
                rs.getObject("tag_created_at", OffsetDateTime.class));
    }
}
