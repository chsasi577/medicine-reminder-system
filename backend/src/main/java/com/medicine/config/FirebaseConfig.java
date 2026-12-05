
package com.medicine.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

import org.springframework.context.annotation.Configuration;

import jakarta.annotation.PostConstruct;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

@Configuration
public class FirebaseConfig {

    @PostConstruct
    public void initializeFirebase() {

        String json = System.getenv("FIREBASE_CREDENTIALS");

        if (json == null || json.isBlank()) {
            System.out.println(
                "Firebase credentials not configured. Skipping initialization."
            );
            return;
        }

        try {
            if (FirebaseApp.getApps().isEmpty()) {

                try (ByteArrayInputStream serviceAccount =
                        new ByteArrayInputStream(
                            json.getBytes(StandardCharsets.UTF_8)
                        )) {

                    FirebaseOptions options =
                        FirebaseOptions.builder()
                            .setCredentials(
                                GoogleCredentials.fromStream(serviceAccount)
                            )
                            .build();

                    FirebaseApp.initializeApp(options);
                }

                System.out.println(
                    "Firebase initialized successfully!"
                );
            }

        } catch (Exception e) {
            throw new IllegalStateException(
                "Firebase initialization failed. Check FIREBASE_CREDENTIALS.",
                e
            );
        }
    }
}
