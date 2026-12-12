package uk.stevelab.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.color.ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

import uk.stevelab.api.RequestValidationException;

class ImageVariantsTest {
    @Test
    void fitScalesTheLongEdgeDownAndKeepsTheAspectRatio() {
        assertThat(ImageVariants.fit(4032, 3024, 1200)).containsExactly(1200, 900);
        assertThat(ImageVariants.fit(3024, 4032, 600)).containsExactly(450, 600);
    }

    @Test
    void fitNeverScalesUp() {
        assertThat(ImageVariants.fit(500, 300, 2048)).containsExactly(500, 300);
    }

    @Test
    void generatesEverySizeAsAReadableJpeg() throws IOException {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpeg(4000, 3000, new Color(0x40, 0x60, 0x80)));

        assertThat(result.width()).isEqualTo(4000);
        assertThat(result.height()).isEqualTo(3000);
        assertThat(result.renditions()).containsOnlyKeys(PhotoVariantKind.GENERATED);
        assertSize(result, PhotoVariantKind.DOWNLOAD, 3840, 2880);
        assertSize(result, PhotoVariantKind.DISPLAY, 2048, 1536);
        assertSize(result, PhotoVariantKind.GRID, 1200, 900);
        assertSize(result, PhotoVariantKind.GRID_SMALL, 600, 450);
        assertSize(result, PhotoVariantKind.THUMBNAIL, 480, 360);
    }

    @Test
    void computesTheDominantColour() {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpeg(800, 600, new Color(0xB3, 0x40, 0x1F)));
        // JPEG compression shifts a solid colour by a step or two.
        Color color = Color.decode(result.dominantColor());
        assertThat(color.getRed()).isBetween(0xB3 - 3, 0xB3 + 3);
        assertThat(color.getGreen()).isBetween(0x40 - 3, 0x40 + 3);
        assertThat(color.getBlue()).isBetween(0x1F - 3, 0x1F + 3);
    }

    @Test
    void doesNotScaleSmallImagesUp() throws IOException {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpeg(500, 300, Color.GRAY));
        assertSize(result, PhotoVariantKind.DOWNLOAD, 500, 300);
        assertSize(result, PhotoVariantKind.GRID, 500, 300);
        assertSize(result, PhotoVariantKind.THUMBNAIL, 480, 288);
    }

    @Test
    void appliesTheExifOrientation() throws IOException {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpegRotatedByExif(400, 200));

        assertThat(result.width()).isEqualTo(200);
        assertThat(result.height()).isEqualTo(400);
        assertSize(result, PhotoVariantKind.DISPLAY, 200, 400);
    }

    @Test
    void flattensTransparencyOntoWhite() {
        BufferedImage transparent = new BufferedImage(50, 50, BufferedImage.TYPE_INT_ARGB);
        ImageVariants.Result result = ImageVariants.generate(TestImages.png(transparent));
        assertThat(result.dominantColor()).isEqualTo("#ffffff");
    }

    @Test
    void rejectsBytesThatAreNotAnImage() {
        assertThatThrownBy(() -> ImageVariants.generate("not an image".getBytes()))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    void refusesImagesOfAHundredMegapixelsOrMoreWithoutDecodingThem() {
        assertThatThrownBy(() -> ImageVariants.generate(TestImages.pngHeaderOnly(10_000, 10_000)))
                .isInstanceOf(RequestValidationException.class)
                .hasMessage("This image is 100 megapixels or more. Make it smaller before uploading.");
        // Just under the limit, the size check passes and decoding fails on the missing pixels instead.
        assertThatThrownBy(() -> ImageVariants.generate(TestImages.pngHeaderOnly(9_999, 10_000)))
                .hasMessage("The uploaded file is not a readable image.");
    }

    @Test
    void appliesTheExifOrientationWhenScalingDown() throws IOException {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpegRotatedByExif(4000, 3000));

        assertThat(result.width()).isEqualTo(3000);
        assertThat(result.height()).isEqualTo(4000);
        assertSize(result, PhotoVariantKind.DOWNLOAD, 2880, 3840);
        assertSize(result, PhotoVariantKind.THUMBNAIL, 360, 480);
    }

    // Linear RGB is built into the JDK. A stored grey of 128 in linear RGB is about 188 in sRGB; read as sRGB
    // (the profile ignored) it would stay 128.
    private static final ICC_Profile LINEAR_RGB = ICC_Profile.getInstance(ColorSpace.CS_LINEAR_RGB);

    @Test
    void convertsAJpegWithAnEmbeddedProfileToSrgb() {
        ImageVariants.Result result = ImageVariants.generate(TestImages.jpegWithProfile(64, 64, new Color(128, 128, 128), LINEAR_RGB));
        assertThat(Color.decode(result.dominantColor()).getGreen()).isBetween(184, 192);
    }

    @Test
    void convertsAPngWithAnEmbeddedProfileToSrgb() {
        ImageVariants.Result result = ImageVariants.generate(TestImages.pngWithProfile(64, 64, new Color(128, 128, 128), LINEAR_RGB));
        Color color = Color.decode(result.dominantColor());
        assertThat(color.getRed()).isBetween(184, 192);
        assertThat(color.getGreen()).isBetween(184, 192);
        assertThat(color.getBlue()).isBetween(184, 192);
    }

    @Test
    void leavesAPngWithoutAProfileAsItIs() {
        ImageVariants.Result result = ImageVariants.generate(TestImages.png(DominantColorTest.solid(64, 64, new Color(128, 128, 128))));
        assertThat(result.dominantColor()).isEqualTo("#808080");
    }

    private static void assertSize(ImageVariants.Result result, PhotoVariantKind kind, int width, int height) throws IOException {
        ImageVariants.Rendition rendition = result.renditions().get(kind);
        assertThat(rendition.width()).as(kind + " width").isEqualTo(width);
        assertThat(rendition.height()).as(kind + " height").isEqualTo(height);
        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(rendition.bytes()));
        assertThat(decoded.getWidth()).as(kind + " encoded width").isEqualTo(width);
        assertThat(decoded.getHeight()).as(kind + " encoded height").isEqualTo(height);
    }
}
