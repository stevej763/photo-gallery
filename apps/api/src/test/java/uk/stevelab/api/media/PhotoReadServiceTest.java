package uk.stevelab.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PhotoReadServiceTest {
    @Test
    void downloadFilenameSwapsTheExtensionForJpg() {
        assertThat(PhotoReadService.downloadFilename("IMG_2041.png")).isEqualTo("IMG_2041.jpg");
        assertThat(PhotoReadService.downloadFilename("holiday.final.jpeg")).isEqualTo("holiday.final.jpg");
        assertThat(PhotoReadService.downloadFilename("noextension")).isEqualTo("noextension.jpg");
        assertThat(PhotoReadService.downloadFilename(null)).isEqualTo("photo.jpg");
    }
}
