package uk.stevelab.api.collections;

public class DownloadsNotAllowedException extends RuntimeException {
    public DownloadsNotAllowedException() {
        super("Downloads are not enabled for this collection.");
    }
}
