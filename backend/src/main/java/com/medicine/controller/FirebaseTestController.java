
package com.medicine.controller;

import com.medicine.entity.DeviceToken;
import com.medicine.repository.DeviceTokenRepository;
import com.medicine.service.FirebasePushService;
import com.google.firebase.messaging.FirebaseMessagingException;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/firebase")
@CrossOrigin(origins = "${FRONTEND_URL:http://localhost:5173}")
public class FirebaseTestController {

    private final DeviceTokenRepository deviceTokenRepository;
    private final FirebasePushService firebasePushService;

    public FirebaseTestController(
            DeviceTokenRepository deviceTokenRepository,
            FirebasePushService firebasePushService) {
        this.deviceTokenRepository = deviceTokenRepository;
        this.firebasePushService = firebasePushService;
    }

    @PostMapping("/test/{userId}")
    public String sendTestNotification(@PathVariable Long userId)
            throws FirebaseMessagingException {

        List<DeviceToken> tokens =
                deviceTokenRepository.findByUser_Id(userId);

        if (tokens.isEmpty()) {
            return "No registered device found for this user.";
        }

        int sentCount = 0;

        for (DeviceToken device : tokens) {
            firebasePushService.sendPushNotification(
                    device.getToken(),
                    "Medicine Reminder Test",
                    "Your Firebase push notification is working!"
            );
            sentCount++;
        }

        return "Test notification sent to " + sentCount + " device(s).";
    }
}
