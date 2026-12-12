package uk.stevelab.api.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;

import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

/**
 * Checks the admin's HTTP Basic credentials against ADMIN_USERNAME / ADMIN_PASSWORD.
 *
 * bcrypt protects stored password hashes, but nothing is stored here: the password comes from the
 * environment, so bcrypt (50-100 ms) on every admin request, image requests included, bought nothing.
 * Comparing SHA-256 digests with MessageDigest.isEqual takes the same time however much of the input
 * matches, and hashing first hides the length too.
 */
class AdminAuthenticationProvider implements AuthenticationProvider {
    private final String username;
    private final byte[] usernameDigest;
    private final byte[] passwordDigest;

    AdminAuthenticationProvider(String username, String password) {
        this.username = username;
        this.usernameDigest = sha256(username);
        this.passwordDigest = sha256(password);
    }

    @Override
    public Authentication authenticate(Authentication authentication) {
        String givenUsername = authentication.getName();
        Object givenPassword = authentication.getCredentials();
        // Both comparisons always run, so a wrong username takes as long as a wrong password.
        boolean usernameMatches = MessageDigest.isEqual(usernameDigest, sha256(givenUsername == null ? "" : givenUsername));
        boolean passwordMatches = MessageDigest.isEqual(passwordDigest, sha256(givenPassword == null ? "" : givenPassword.toString()));
        if (!(usernameMatches & passwordMatches)) {
            throw new BadCredentialsException("Bad credentials");
        }
        return UsernamePasswordAuthenticationToken.authenticated(username, null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available.", exception);
        }
    }
}
