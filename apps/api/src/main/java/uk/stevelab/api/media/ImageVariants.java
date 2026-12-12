package uk.stevelab.api.media;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.EnumMap;
import java.util.Map;

import net.coobird.thumbnailator.Thumbnails;

/** Turns uploaded bytes into the JPEG variants we serve, plus the photo's dominant colour. */
public final class ImageVariants {
    private ImageVariants() {
    }

    public record Rendition(byte[] bytes, int width, int height) {
    }

    /** width and height are the original's after applying its EXIF orientation. */
    public record Result(int width, int height, String dominantColor, Map<PhotoVariantKind, Rendition> renditions) {
    }

    /** @throws IllegalArgumentException when the bytes are not an image we can read */
    public static Result generate(byte[] original) {
        BufferedImage source = readUpright(original);
        Map<PhotoVariantKind, Rendition> renditions = new EnumMap<>(PhotoVariantKind.class);
        BufferedImage previous = source;
        BufferedImage thumbnail = null;
        try {
            for (PhotoVariantKind kind : PhotoVariantKind.GENERATED) {
                int[] size = fit(source.getWidth(), source.getHeight(), kind.longEdge());
                BufferedImage scaled = previous.getWidth() == size[0] && previous.getHeight() == size[1]
                        ? previous
                        : Thumbnails.of(previous).forceSize(size[0], size[1]).asBufferedImage();
                renditions.put(kind, new Rendition(jpeg(scaled, kind.jpegQuality()), size[0], size[1]));
                previous = scaled;
                thumbnail = scaled;
            }
        } catch (IOException exception) {
            throw new IllegalArgumentException("The uploaded image could not be processed.", exception);
        }
        return new Result(source.getWidth(), source.getHeight(), DominantColor.of(thumbnail), renditions);
    }

    /** The size that fits within longEdge on its longest side, keeping the aspect ratio. Never scales up. */
    static int[] fit(int width, int height, int longEdge) {
        int longest = Math.max(width, height);
        if (longest <= longEdge) return new int[] { width, height };
        double scale = (double) longEdge / longest;
        return new int[] {
                Math.max(1, (int) Math.round(width * scale)),
                Math.max(1, (int) Math.round(height * scale)) };
    }

    /**
     * Decodes the image the right way up. Thumbnailator applies the EXIF orientation only when it reads the
     * bytes itself (ImageIO.read ignores it, so phone portraits came out sideways). Transparency is flattened
     * onto white, because JPEG has no alpha channel.
     */
    private static BufferedImage readUpright(byte[] original) {
        BufferedImage decoded;
        try {
            decoded = Thumbnails.of(new ByteArrayInputStream(original)).scale(1.0).asBufferedImage();
        } catch (IOException | RuntimeException exception) {
            throw new IllegalArgumentException("The uploaded file is not a readable image.", exception);
        }
        if (decoded.getType() == BufferedImage.TYPE_INT_RGB) return decoded;
        BufferedImage rgb = new BufferedImage(decoded.getWidth(), decoded.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = rgb.createGraphics();
        try {
            graphics.drawImage(decoded, 0, 0, Color.WHITE, null);
        } finally {
            graphics.dispose();
        }
        return rgb;
    }

    private static byte[] jpeg(BufferedImage image, double quality) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        Thumbnails.of(image).scale(1.0).outputFormat("jpg").outputQuality(quality).toOutputStream(output);
        return output.toByteArray();
    }
}
