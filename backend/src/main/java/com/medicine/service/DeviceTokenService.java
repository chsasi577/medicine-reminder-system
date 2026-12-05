

package com.medicine.service;

import com.medicine.entity.DeviceToken;
import com.medicine.entity.User;
import com.medicine.repository.DeviceTokenRepository;
import com.medicine.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeviceTokenService {

    private final DeviceTokenRepository deviceTokenRepository;
    private final UserRepository userRepository;

    public DeviceTokenService(
            DeviceTokenRepository deviceTokenRepository,
            UserRepository userRepository) {

        this.deviceTokenRepository = deviceTokenRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public String registerDevice(
            Long userId,
            String token,
            String platform) {

        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException(
                    "Device token is required");
        }

        if (platform == null ||
                !(platform.equalsIgnoreCase("ANDROID") ||
                  platform.equalsIgnoreCase("WINDOWS"))) {

            throw new IllegalArgumentException(
                    "Platform must be ANDROID or WINDOWS");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        DeviceToken deviceToken = deviceTokenRepository
                .findByToken(token)
                .orElseGet(DeviceToken::new);

        deviceToken.setToken(token);
        deviceToken.setPlatform(platform.toUpperCase());
        deviceToken.setUser(user);

        deviceTokenRepository.save(deviceToken);

        return "Device registered successfully!";
    }
}
