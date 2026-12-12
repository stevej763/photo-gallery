package uk.stevelab.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;

class RequiredSettingsTest {
    @Test
    void listsUnsetAndBlankSettings() {
        Map<String, String> env = new HashMap<>();
        RequiredSettings.NAMES.forEach(name -> env.put(name, "value"));
        assertThat(RequiredSettings.missing(env)).isEmpty();

        env.remove("ADMIN_PASSWORD");
        env.put("S3_SECRET_KEY", "  ");
        assertThat(RequiredSettings.missing(env)).containsExactly("ADMIN_PASSWORD", "S3_SECRET_KEY");
        assertThat(RequiredSettings.message(RequiredSettings.missing(env))).isEqualTo(
                "Cannot start: required settings are not set: ADMIN_PASSWORD, S3_SECRET_KEY. "
                        + "Set them in .env (see .env.example) and start again.");
    }
}
