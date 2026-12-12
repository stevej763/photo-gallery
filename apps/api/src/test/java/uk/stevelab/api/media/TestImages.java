package uk.stevelab.api.media;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;
import java.util.zip.Deflater;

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

    /** A solid-colour JPEG whose pixel values are in profile's colour space, with the profile embedded (APP2). */
    public static byte[] jpegWithProfile(int width, int height, Color stored, ICC_Profile profile) {
        byte[] jpeg = jpeg(width, height, stored);
        byte[] data = profile.getData();
        int app0Length = ((jpeg[4] & 0xFF) << 8) | (jpeg[5] & 0xFF);
        int insertAt = 4 + app0Length;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        output.write(jpeg, 0, insertAt);
        int length = 2 + 14 + data.length;
        output.writeBytes(new byte[] { (byte) 0xFF, (byte) 0xE2, (byte) (length >> 8), (byte) length });
        output.writeBytes("ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII));
        output.writeBytes(new byte[] { 1, 1 }); // chunk 1 of 1
        output.writeBytes(data);
        output.write(jpeg, insertAt, jpeg.length - insertAt);
        return output.toByteArray();
    }

    /** A solid-colour PNG whose pixel values are in profile's colour space, with the profile in an iCCP chunk. */
    public static byte[] pngWithProfile(int width, int height, Color stored, ICC_Profile profile) {
        byte[] png = png(DominantColorTest.solid(width, height, stored));
        Deflater deflater = new Deflater();
        deflater.setInput(profile.getData());
        deflater.finish();
        ByteArrayOutputStream compressed = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        while (!deflater.finished()) compressed.write(buffer, 0, deflater.deflate(buffer));
        deflater.end();
        ByteArrayOutputStream chunk = new ByteArrayOutputStream();
        chunk.writeBytes("iCCPprofile\0\0".getBytes(StandardCharsets.US_ASCII)); // type, name, terminator, compression 0
        chunk.writeBytes(compressed.toByteArray());
        byte[] typeAndData = chunk.toByteArray();
        CRC32 crc = new CRC32();
        crc.update(typeAndData);
        int afterHeader = 8 + 25; // signature, then the IHDR chunk
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        output.write(png, 0, afterHeader);
        output.writeBytes(ByteBuffer.allocate(4).putInt(typeAndData.length - 4).array());
        output.writeBytes(typeAndData);
        output.writeBytes(ByteBuffer.allocate(4).putInt((int) crc.getValue()).array());
        output.write(png, afterHeader, png.length - afterHeader);
        return output.toByteArray();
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
