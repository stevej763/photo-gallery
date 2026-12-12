package uk.stevelab.api.account;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import uk.stevelab.api.RequestValidationException;

/**
 * The password a person signs in to the admin with. It starts as ADMIN_PASSWORD; the admin must replace it,
 * and the replacement is stored as a bcrypt hash (admin_password). From then on ADMIN_PASSWORD no longer signs
 * anyone in, though it stays the admin server's own HTTP Basic credential for the API.
 */
@Service
public class AdminAccountService {
    static final int MIN_PASSWORD_LENGTH = 12;
    /** bcrypt reads at most 72 bytes; Spring's encoder refuses longer input rather than ignore the rest. */
    static final int MAX_PASSWORD_BYTES = 72;

    private final JdbcClient jdbcClient;
    private final PasswordEncoder passwordEncoder;
    private final byte[] usernameDigest;
    private final byte[] initialPasswordDigest;

    public AdminAccountService(JdbcClient jdbcClient, PasswordEncoder passwordEncoder,
            @Value("${app.admin.username}") String username, @Value("${app.admin.password}") String initialPassword) {
        this.jdbcClient = jdbcClient;
        this.passwordEncoder = passwordEncoder;
        this.usernameDigest = sha256(username);
        this.initialPasswordDigest = sha256(initialPassword);
    }

    public AdminAccountResponse get() {
        return new AdminAccountResponse(stored().map(StoredPassword::changedAt).orElse(null));
    }

    public AdminAccountResponse signIn(String username, String password) {
        Optional<StoredPassword> stored = stored();
        // Both checks always run, so a wrong username takes as long as a wrong password.
        boolean usernameMatches = MessageDigest.isEqual(usernameDigest, sha256(username));
        boolean passwordMatches = passwordMatches(password, stored);
        if (!(usernameMatches & passwordMatches)) {
            throw new InvalidAdminCredentialsException("The username or password was not accepted.");
        }
        return new AdminAccountResponse(stored.map(StoredPassword::changedAt).orElse(null));
    }

    public AdminAccountResponse changePassword(String currentPassword, String newPassword) {
        if (!passwordMatches(currentPassword, stored())) {
            throw new InvalidAdminCredentialsException("The current password is not right.");
        }
        String password = newPassword == null ? "" : newPassword;
        if (password.codePointCount(0, password.length()) < MIN_PASSWORD_LENGTH) {
            throw new RequestValidationException("Use at least " + MIN_PASSWORD_LENGTH + " characters.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new RequestValidationException("Use at most " + MAX_PASSWORD_BYTES + " characters (fewer with accents or emoji).");
        }
        if (password.equals(currentPassword) || MessageDigest.isEqual(initialPasswordDigest, sha256(password))) {
            throw new RequestValidationException("Choose a new password: not the current one, and not the one in ADMIN_PASSWORD.");
        }
        OffsetDateTime changedAt = jdbcClient.sql("""
                INSERT INTO admin_password (id, password_hash, changed_at) VALUES (TRUE, :hash, now())
                ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash, changed_at = EXCLUDED.changed_at
                RETURNING changed_at
                """).param("hash", passwordEncoder.encode(password)).query(OffsetDateTime.class).single();
        return new AdminAccountResponse(changedAt);
    }

    /** The stored password when there is one, otherwise ADMIN_PASSWORD. */
    private boolean passwordMatches(String password, Optional<StoredPassword> stored) {
        String given = password == null ? "" : password;
        if (stored.isPresent()) {
            return given.getBytes(StandardCharsets.UTF_8).length <= MAX_PASSWORD_BYTES
                    && passwordEncoder.matches(given, stored.get().hash());
        }
        return MessageDigest.isEqual(initialPasswordDigest, sha256(given));
    }

    private Optional<StoredPassword> stored() {
        return jdbcClient.sql("SELECT password_hash, changed_at FROM admin_password")
                .query((rs, row) -> new StoredPassword(rs.getString("password_hash"), rs.getObject("changed_at", OffsetDateTime.class)))
                .optional();
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest((value == null ? "" : value).getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available.", exception);
        }
    }

    private record StoredPassword(String hash, OffsetDateTime changedAt) {
    }
}
