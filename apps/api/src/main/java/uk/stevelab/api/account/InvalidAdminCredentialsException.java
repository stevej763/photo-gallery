package uk.stevelab.api.account;

/** A wrong admin password (answered with 401), so the admin server can count it against its rate limit. */
public class InvalidAdminCredentialsException extends RuntimeException {
    public InvalidAdminCredentialsException(String message) {
        super(message);
    }
}
