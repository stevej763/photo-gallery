package uk.stevelab.api.media;

import java.io.ByteArrayInputStream;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.Delete;
import software.amazon.awssdk.services.s3.model.DeleteObjectsRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectsResponse;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.ObjectIdentifier;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Service
public class MediaStorageService {
    private static final Logger log = LoggerFactory.getLogger(MediaStorageService.class);
    private static final int MAX_KEYS_PER_DELETE = 1000;

    private final S3Client s3Client;
    private final String bucket;

    public MediaStorageService(S3Client s3Client, @Value("${app.storage.bucket}") String bucket) {
        this.s3Client = s3Client;
        this.bucket = bucket;
    }

    /** The bucket must already exist: compose has Garage create it on first start. */
    public void put(String objectKey, String contentType, byte[] data) {
        s3Client.putObject(PutObjectRequest.builder()
                .bucket(bucket)
                .key(objectKey)
                .contentType(contentType)
                .contentLength((long) data.length)
                .build(), RequestBody.fromInputStream(new ByteArrayInputStream(data), data.length));
    }

    public byte[] get(String objectKey) {
        return s3Client.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(objectKey).build()).asByteArray();
    }

    /**
     * Deletes stored objects. Failures are logged, not thrown: callers use this for cleanup after the
     * database rows are already gone, so there is nothing left to roll back.
     */
    public void delete(List<String> objectKeys) {
        for (int start = 0; start < objectKeys.size(); start += MAX_KEYS_PER_DELETE) {
            List<ObjectIdentifier> batch = objectKeys.subList(start, Math.min(start + MAX_KEYS_PER_DELETE, objectKeys.size()))
                    .stream().map(key -> ObjectIdentifier.builder().key(key).build()).toList();
            try {
                DeleteObjectsResponse response = s3Client.deleteObjects(DeleteObjectsRequest.builder()
                        .bucket(bucket)
                        .delete(Delete.builder().objects(batch).quiet(true).build())
                        .build());
                response.errors().forEach(error -> log.warn("Could not delete stored object {}: {}", error.key(), error.message()));
            } catch (RuntimeException exception) {
                log.warn("Could not delete {} stored objects", batch.size(), exception);
            }
        }
    }

    /** Deletes the objects once the current transaction commits, or straight away if there is none. */
    public void deleteAfterCommit(List<String> objectKeys) {
        if (objectKeys.isEmpty()) return;
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            delete(objectKeys);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                delete(objectKeys);
            }
        });
    }
}