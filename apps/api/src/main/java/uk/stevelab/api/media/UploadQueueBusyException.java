package uk.stevelab.api.media;

public class UploadQueueBusyException extends RuntimeException {
    public UploadQueueBusyException() {
        super("Other uploads are still being processed. Try this photo again in a few minutes.");
    }
}
