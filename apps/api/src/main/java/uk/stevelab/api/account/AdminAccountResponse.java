package uk.stevelab.api.account;

import java.time.OffsetDateTime;

/** passwordChangedAt is null while the admin still has the first password (ADMIN_PASSWORD) and must change it. */
public record AdminAccountResponse(OffsetDateTime passwordChangedAt) {
}
