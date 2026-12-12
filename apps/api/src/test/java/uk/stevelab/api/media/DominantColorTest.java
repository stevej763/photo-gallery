package uk.stevelab.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;

import org.junit.jupiter.api.Test;

class DominantColorTest {
    @Test
    void aSolidImageIsItsOwnColour() {
        assertThat(DominantColor.of(solid(10, 10, new Color(0xB3, 0x40, 0x1F)))).isEqualTo("#b3401f");
    }

    @Test
    void averagesEveryPixel() {
        BufferedImage image = solid(10, 10, Color.BLACK);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 5, 10);
        graphics.dispose();
        assertThat(DominantColor.of(image)).isEqualTo("#808080");
    }

    static BufferedImage solid(int width, int height, Color color) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(color);
        graphics.fillRect(0, 0, width, height);
        graphics.dispose();
        return image;
    }
}
