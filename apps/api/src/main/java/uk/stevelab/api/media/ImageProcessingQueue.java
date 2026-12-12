package uk.stevelab.api.media;

import java.time.Duration;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

import org.springframework.stereotype.Component;

/**
 * Lets one upload at a time read and resize its image: decoding a large photo takes hundreds of MB, so
 * parallel uploads wait their turn, first come first served, instead of running the API out of memory.
 */
@Component
public class ImageProcessingQueue {
    static final Duration MAX_WAIT = Duration.ofMinutes(5);

    private final Semaphore turn = new Semaphore(1, true);

    public <T> T run(Supplier<T> work) {
        try {
            if (!turn.tryAcquire(MAX_WAIT.toMillis(), TimeUnit.MILLISECONDS)) throw new UploadQueueBusyException();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new UploadQueueBusyException();
        }
        try {
            return work.get();
        } finally {
            turn.release();
        }
    }
}
