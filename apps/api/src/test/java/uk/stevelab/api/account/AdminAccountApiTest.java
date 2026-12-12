package uk.stevelab.api.account;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import uk.stevelab.api.IntegrationTest;

/** The admin credentials in IntegrationTest are admin / admin: "admin" is the first password. */
class AdminAccountApiTest extends IntegrationTest {
    private static final String NEW_PASSWORD = "correct horse battery";

    private ResultActions signIn(String username, String password) throws Exception {
        return mvc.perform(admin(json(post("/api/v1/admin/account/sign-in"), """
                {"username": "%s", "password": "%s"}
                """.formatted(username, password))));
    }

    private ResultActions changePassword(String current, String next) throws Exception {
        return mvc.perform(admin(json(put("/api/v1/admin/account/password"), """
                {"currentPassword": "%s", "newPassword": "%s"}
                """.formatted(current, next))));
    }

    @Test
    void theFirstPasswordSignsInAndMustBeChanged() throws Exception {
        mvc.perform(admin(get("/api/v1/admin/account")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passwordChangedAt").isEmpty());
        signIn("admin", "admin").andExpect(status().isOk()).andExpect(jsonPath("$.passwordChangedAt").isEmpty());
        signIn("admin", "wrong").andExpect(status().isUnauthorized());
        signIn("someone", "admin").andExpect(status().isUnauthorized());
    }

    @Test
    void afterAChangeOnlyTheNewPasswordSignsIn() throws Exception {
        changePassword("admin", NEW_PASSWORD).andExpect(status().isOk()).andExpect(jsonPath("$.passwordChangedAt").isNotEmpty());

        signIn("admin", NEW_PASSWORD).andExpect(status().isOk()).andExpect(jsonPath("$.passwordChangedAt").isNotEmpty());
        signIn("admin", "admin").andExpect(status().isUnauthorized());
        mvc.perform(admin(get("/api/v1/admin/account"))).andExpect(jsonPath("$.passwordChangedAt").isNotEmpty());

        changePassword(NEW_PASSWORD, "another long password").andExpect(status().isOk());
        signIn("admin", NEW_PASSWORD).andExpect(status().isUnauthorized());
        signIn("admin", "another long password").andExpect(status().isOk());
    }

    @Test
    void refusesAWrongCurrentPasswordAndWeakOrReusedPasswords() throws Exception {
        changePassword("wrong", NEW_PASSWORD).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("The current password is not right."));
        changePassword("admin", "short").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Use at least 12 characters."));
        changePassword("admin", "x".repeat(73)).andExpect(status().isBadRequest());

        changePassword("admin", NEW_PASSWORD).andExpect(status().isOk());
        changePassword(NEW_PASSWORD, NEW_PASSWORD).andExpect(status().isBadRequest());
        signIn("admin", NEW_PASSWORD).andExpect(status().isOk());
    }

    @Test
    void needsTheAdminServersCredentials() throws Exception {
        mvc.perform(json(post("/api/v1/admin/account/sign-in"), """
                {"username": "admin", "password": "admin"}
                """)).andExpect(status().isUnauthorized());
    }
}
