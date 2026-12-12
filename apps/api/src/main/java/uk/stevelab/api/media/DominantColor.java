package uk.stevelab.api.media;

import java.awt.image.BufferedImage;

/** The placeholder colour shown while a photo loads: the average of every pixel, as #rrggbb. */
public final class DominantColor {
    private DominantColor() {
    }

    /** Pass a small image (a thumbnail): every pixel is read. */
    public static String of(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        long red = 0;
        long green = 0;
        long blue = 0;
        int[] row = new int[width];
        for (int y = 0; y < height; y++) {
            image.getRGB(0, y, width, 1, row, 0, width);
            for (int rgb : row) {
                red += (rgb >> 16) & 0xFF;
                green += (rgb >> 8) & 0xFF;
                blue += rgb & 0xFF;
            }
        }
        long pixels = (long) width * height;
        return "#%02x%02x%02x".formatted(average(red, pixels), average(green, pixels), average(blue, pixels));
    }

    private static int average(long total, long count) {
        return (int) Math.round((double) total / count);
    }
}
