package uk.stevelab.api.media;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;

import javax.imageio.ImageIO;

/** Builds small image files for tests. */
public final class TestImages {
    private TestImages() {
    }

    public static byte[] jpeg(int width, int height, Color color) {
        return encode(DominantColorTest.solid(width, height, color), "jpg");
    }

    public static byte[] png(BufferedImage image) {
        return encode(image, "png");
    }

    /**
     * A JPEG whose pixels are stored width x height but whose EXIF orientation says to rotate it 90 degrees
     * clockwise (orientation 6), as phone cameras do for portrait shots.
     */
    public static byte[] jpegRotatedByExif(int storedWidth, int storedHeight) {
        byte[] jpeg = jpeg(storedWidth, storedHeight, Color.GRAY);
        byte[] exif = {
                (byte) 0xFF, (byte) 0xE1, 0, 34, // APP1, length 34 (includes these two length bytes)
                'E', 'x', 'i', 'f', 0, 0,
                'M', 'M', 0, 42, 0, 0, 0, 8, // big-endian TIFF header, first IFD at offset 8
                0, 1, // one entry
                0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, // Orientation (0x0112), SHORT, count 1, value 6
                0, 0, 0, 0 }; // no next IFD
        // Insert after SOI and the JFIF APP0 segment that ImageIO writes.
        int app0Length = ((jpeg[4] & 0xFF) << 8) | (jpeg[5] & 0xFF);
        int insertAt = 4 + app0Length;
        byte[] result = new byte[jpeg.length + exif.length];
        System.arraycopy(jpeg, 0, result, 0, insertAt);
        System.arraycopy(exif, 0, result, insertAt, exif.length);
        System.arraycopy(jpeg, insertAt, result, insertAt + exif.length, jpeg.length - insertAt);
        return result;
    }

    /**
     * The start of a PNG that claims to be width x height: the signature and the IHDR chunk, no pixels. Enough
     * for a reader to report its size, so a test can check the size limit without building a huge image.
     */
    public static byte[] pngHeaderOnly(int width, int height) {
        ByteBuffer ihdr = ByteBuffer.allocate(17).put("IHDR".getBytes(StandardCharsets.US_ASCII))
                .putInt(width).putInt(height).put((byte) 8).put((byte) 2).put((byte) 0).put((byte) 0).put((byte) 0);
        CRC32 crc = new CRC32();
        crc.update(ihdr.array());
        return ByteBuffer.allocate(8 + 4 + 17 + 4)
                .put(new byte[] { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' })
                .putInt(13).put(ihdr.array()).putInt((int) crc.getValue()).array();
    }

    private static byte[] encode(BufferedImage image, String format) {
        try {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            ImageIO.write(image, format, output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
