package uk.stevelab.api.media;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.EnumMap;
import java.util.Iterator;
import java.util.Map;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import net.coobird.thumbnailator.Thumbnails;

import uk.stevelab.api.RequestValidationException;

/** Turns uploaded bytes into the JPEG variants we serve, plus the photo's dominant colour. */
public final class ImageVariants {
    private ImageVariants() {
    }

    public record Rendition(byte[] bytes, int width, int height) {
    }

    /** width and height are the original's after applying its EXIF orientation. */
    public record Result(int width, int height, String dominantColor, Map<PhotoVariantKind, Rendition> renditions) {
    }

    /** Images of this many pixels or more are refused before decoding: a 100 MP photo takes 300-400 MB decoded. */
    static final long MAX_PIXELS = 100_000_000L;

    /** @throws RequestValidationException when the bytes are not an image we can read, or it is too large */
    public static Result generate(byte[] original) {
        int[] stored = storedSize(original);
        if ((long) stored[0] * stored[1] >= MAX_PIXELS) {
            throw new RequestValidationException("This image is 100 megapixels or more. Make it smaller before uploading.");
        }
        BufferedImage largest = readUpright(original, stored, PhotoVariantKind.GENERATED.getFirst().longEdge());
        // The EXIF orientation may have turned the image a quarter turn: compare the long sides' directions.
        boolean turned = (stored[0] > stored[1]) != (largest.getWidth() > largest.getHeight()) && stored[0] != stored[1];
        int width = turned ? stored[1] : stored[0];
        int height = turned ? stored[0] : stored[1];

        Map<PhotoVariantKind, Rendition> renditions = new EnumMap<>(PhotoVariantKind.class);
        BufferedImage previous = largest;
        BufferedImage thumbnail = null;
        try {
            for (PhotoVariantKind kind : PhotoVariantKind.GENERATED) {
                int[] size = fit(width, height, kind.longEdge());
                BufferedImage scaled = previous.getWidth() == size[0] && previous.getHeight() == size[1]
                        ? previous
                        : Thumbnails.of(previous).forceSize(size[0], size[1]).asBufferedImage();
                renditions.put(kind, new Rendition(jpeg(scaled, kind.jpegQuality()), scaled.getWidth(), scaled.getHeight()));
                previous = scaled;
                thumbnail = scaled;
            }
        } catch (IOException exception) {
            throw new RequestValidationException("The uploaded image could not be processed.", exception);
        }
        return new Result(width, height, DominantColor.of(thumbnail), renditions);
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

    /** Width and height as stored (before the EXIF orientation), read from the header without decoding the pixels. */
    private static int[] storedSize(byte[] original) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(original))) {
            Iterator<ImageReader> readers = input == null ? null : ImageIO.getImageReaders(input);
            if (readers == null || !readers.hasNext()) throw notReadable(null);
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                return new int[] { reader.getWidth(0), reader.getHeight(0) };
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException exception) {
            if (exception instanceof RequestValidationException validation) throw validation;
            throw notReadable(exception);
        }
    }

    /**
     * Decodes the image the right way up, already scaled down to fit longEdge, so no full-size copy is kept:
     * only the decoder holds the full image, briefly. Thumbnailator applies the EXIF orientation only when it
     * reads the bytes itself (ImageIO.read ignores it, so phone portraits came out sideways). Transparency is
     * flattened onto white, because JPEG has no alpha channel.
     */
    private static BufferedImage readUpright(byte[] original, int[] stored, int longEdge) {
        double scale = Math.min(1.0, (double) longEdge / Math.max(stored[0], stored[1]));
        BufferedImage decoded;
        try {
            decoded = Thumbnails.of(new ByteArrayInputStream(original)).scale(scale).asBufferedImage();
        } catch (IOException | RuntimeException exception) {
            throw notReadable(exception);
        }
        if (decoded.getType() == BufferedImage.TYPE_INT_RGB || decoded.getType() == BufferedImage.TYPE_3BYTE_BGR) {
            return decoded;
        }
        BufferedImage rgb = new BufferedImage(decoded.getWidth(), decoded.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = rgb.createGraphics();
        try {
            graphics.drawImage(decoded, 0, 0, Color.WHITE, null);
        } finally {
            graphics.dispose();
        }
        return rgb;
    }

    private static RequestValidationException notReadable(Exception cause) {
        return new RequestValidationException("The uploaded file is not a readable image.", cause);
    }

    private static byte[] jpeg(BufferedImage image, double quality) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        Thumbnails.of(image).scale(1.0).outputFormat("jpg").outputQuality(quality).toOutputStream(output);
        return output.toByteArray();
    }
}
