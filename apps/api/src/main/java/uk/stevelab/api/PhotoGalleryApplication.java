package uk.stevelab.api;

import java.util.List;

import org.slf4j.LoggerFactory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class PhotoGalleryApplication {
    public static void main(String[] args) {
        List<String> missing = RequiredSettings.missing(System.getenv());
        if (!missing.isEmpty()) {
            LoggerFactory.getLogger(PhotoGalleryApplication.class).error(RequiredSettings.message(missing));
            System.exit(1);
        }
        SpringApplication.run(PhotoGalleryApplication.class, args);
    }
}
