
package com.medicine.controller;

import com.medicine.service.DeviceTokenService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/device-tokens")
@CrossOrigin(origins = "${FRONTEND_URL:http://localhost:5173}")
public class DeviceTokenController {

    private final DeviceTokenService deviceTokenService;

    public DeviceTokenController(
            DeviceTokenService deviceTokenService) {
        this.deviceTokenService = deviceTokenService;
    }

    @PostMapping("/{userId}")
    public ResponseEntity<?> registerDevice(
            @PathVariable Long userId,
            @RequestBody Map<String, String> request) {

        String token = request.get("token");
        String platform = request.get("platform");

        String message = deviceTokenService.registerDevice(
                userId,
                token,
                platform
        );

        return ResponseEntity.ok(
                Map.of("message", message)
        );
    }
}
