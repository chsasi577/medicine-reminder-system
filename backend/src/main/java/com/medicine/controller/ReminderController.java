
package com.medicine.controller;

import com.medicine.entity.ReminderLog;
import com.medicine.repository.ReminderLogRepository;
import com.medicine.service.ReminderService;

import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reminders")
@CrossOrigin(origins = "${FRONTEND_URL:http://localhost:5173}")
public class ReminderController {

    private final ReminderLogRepository reminderLogRepository;
    private final ReminderService reminderService;

    public ReminderController(
            ReminderLogRepository reminderLogRepository,
            ReminderService reminderService) {

        this.reminderLogRepository = reminderLogRepository;
        this.reminderService = reminderService;
    }

    // Python calls this endpoint to generate today's reminders
    @PostMapping("/generate-today")
    public Map<String, Object> generateTodayReminders() {

        int createdCount = reminderService.generateTodayReminders();

        return Map.of(
                "message", "Today's reminders generated successfully!",
                "createdCount", createdCount
        );
    }

    // Get today's reminders
    @GetMapping("/{userId}")
    public List<Map<String, Object>> getTodayReminders(
            @PathVariable Long userId) {

        List<ReminderLog> reminders =
                reminderLogRepository
                        .findByMedicine_User_IdAndReminderDate(
                                userId,
                                LocalDate.now()
                        );

        return reminders.stream()
                .map(this::convertToMap)
                .toList();
    }

    // Get complete reminder history
    @GetMapping("/{userId}/history")
    public List<Map<String, Object>> getReminderHistory(
            @PathVariable Long userId) {

        List<ReminderLog> reminders =
                reminderLogRepository
                        .findByMedicine_User_IdOrderByReminderDateDescReminderTimeDesc(
                                userId
                        );

        return reminders.stream()
                .map(this::convertToMap)
                .toList();
    }

    // Convert reminder into response
    private Map<String, Object> convertToMap(ReminderLog reminder) {

        return Map.of(
                "id", reminder.getId(),
                "medicineId", reminder.getMedicine().getId(),
                "medicineName", reminder.getMedicine().getMedicineName(),
                "dosage", reminder.getMedicine().getDosage(),
                "reminderDate", reminder.getReminderDate(),
                "reminderTime", reminder.getReminderTime(),
                "status", reminder.getStatus(),
                "snoozedUntil",
                reminder.getSnoozedUntil() == null
                        ? ""
                        : reminder.getSnoozedUntil().toString()
        );
    }

    // Mark reminder as Taken or Missed
    @PutMapping("/{userId}/{reminderId}/status")
    public Map<String, Object> updateReminderStatus(
            @PathVariable Long userId,
            @PathVariable Long reminderId,
            @RequestBody Map<String, String> request) {

        ReminderLog reminder =
                reminderService.updateReminderStatus(
                        reminderId,
                        userId,
                        request.get("status")
                );

        return Map.of(
                "message", "Reminder status updated successfully!",
                "reminderId", reminder.getId(),
                "status", reminder.getStatus()
        );
    }

    // Snooze a reminder
    @PutMapping("/{userId}/{reminderId}/snooze")
    public Map<String, Object> snoozeReminder(
            @PathVariable Long userId,
            @PathVariable Long reminderId,
            @RequestBody Map<String, Integer> request) {

        int minutes = request.getOrDefault("minutes", 5);

        ReminderLog reminder =
                reminderService.snoozeReminder(
                        reminderId,
                        userId,
                        minutes
                );

        return Map.of(
                "message", "Reminder snoozed successfully!",
                "reminderId", reminder.getId(),
                "status", reminder.getStatus(),
                "snoozedUntil", reminder.getSnoozedUntil().toString()
        );
    }
}
