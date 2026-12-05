package com.medicine.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import org.springframework.context.annotation.Configuration;

import jakarta.annotation.PostConstruct;
import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

@Configuration
public class FirebaseConfig {

    @PostConstruct
    public void initializeFirebase() throws IOException {

        if (FirebaseApp.getApps().isEmpty()) {

            String json = System.getenv("FIREBASE_CREDENTIALS");

            try (InputStream serviceAccount =
                     (json != null && !json.isBlank())
                         ? new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8))
                         : new FileInputStream("firebase/serviceAccountKey.json")) {

                FirebaseOptions options =
                    FirebaseOptions.builder()
                        .setCredentials(GoogleCredentials.fromStream(serviceAccount))
                        .build();

                FirebaseApp.initializeApp(options);
            }

            System.out.println("Firebase initialized successfully!");
        }
    }
}