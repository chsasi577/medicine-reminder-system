
package com.medicine.service;

import com.medicine.entity.Medicine;
import com.medicine.entity.MedicineReminder;
import com.medicine.entity.ReminderLog;

import com.medicine.repository.MedicineRepository;
import com.medicine.repository.MedicineReminderRepository;
import com.medicine.repository.ReminderLogRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Service
public class ReminderService {

    private final ReminderLogRepository reminderLogRepository;
    private final MedicineRepository medicineRepository;
    private final MedicineReminderRepository medicineReminderRepository;

    public ReminderService(
            ReminderLogRepository reminderLogRepository,
            MedicineRepository medicineRepository,
            MedicineReminderRepository medicineReminderRepository) {

        this.reminderLogRepository = reminderLogRepository;
        this.medicineRepository = medicineRepository;
        this.medicineReminderRepository = medicineReminderRepository;
    }

    // Python calls this method to generate today's reminder records
    @Transactional
    public int generateTodayReminders() {

        LocalDate today = LocalDate.now();
        int createdCount = 0;

        List<Medicine> medicines = medicineRepository.findAll();

        for (Medicine medicine : medicines) {

            if (medicine.getStartDate() == null ||
                    medicine.getEndDate() == null) {
                continue;
            }

            if (today.isBefore(medicine.getStartDate()) ||
                    today.isAfter(medicine.getEndDate())) {
                continue;
            }

            List<MedicineReminder> schedules =
                    medicineReminderRepository
                            .findByMedicineAndEnabledTrue(medicine);

            for (MedicineReminder schedule : schedules) {

                LocalTime time = schedule.getReminderTime();

                boolean exists = reminderLogRepository
                        .findByMedicine_IdAndReminderDateAndReminderTime(
                                medicine.getId(),
                                today,
                                time
                        )
                        .isPresent();

                if (!exists) {

                    ReminderLog log = new ReminderLog();

                    log.setMedicine(medicine);
                    log.setReminderDate(today);
                    log.setReminderTime(time);
                    log.setStatus("PENDING");

                    reminderLogRepository.save(log);
                    createdCount++;
                }
            }
        }

        return createdCount;
    }

    // Update reminder status
    @Transactional
    public ReminderLog updateReminderStatus(
            Long reminderId,
            Long userId,
            String status) {

        if (status == null ||
                (!status.equalsIgnoreCase("TAKEN") &&
                 !status.equalsIgnoreCase("MISSED"))) {

            throw new IllegalArgumentException(
                    "Status must be TAKEN or MISSED."
            );
        }

        ReminderLog reminder = reminderLogRepository
                .findByIdAndMedicine_User_Id(reminderId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Reminder not found for this user."
                        ));

        if (!"PENDING".equals(reminder.getStatus())) {
            throw new IllegalArgumentException(
                    "This reminder has already been updated."
            );
        }

        LocalDateTime now = LocalDateTime.now();
        String updatedStatus = status.toUpperCase();

        reminder.setStatus(updatedStatus);
        reminder.setResponseAt(now);

        if ("TAKEN".equals(updatedStatus)) {
            reminder.setTakenAt(now);
        }

        reminder.setSnoozedUntil(null);

        return reminderLogRepository.save(reminder);
    }

    // Snooze a pending reminder
    @Transactional
    public ReminderLog snoozeReminder(
            Long reminderId,
            Long userId,
            int minutes) {

        if (minutes != 5 && minutes != 10 && minutes != 15) {
            throw new IllegalArgumentException(
                    "Snooze duration must be 5, 10, or 15 minutes."
            );
        }

        ReminderLog reminder = reminderLogRepository
                .findByIdAndMedicine_User_Id(reminderId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Reminder not found for this user."
                        ));

        if (!"PENDING".equals(reminder.getStatus())) {
            throw new IllegalArgumentException(
                    "Only pending reminders can be snoozed."
            );
        }

        reminder.setSnoozedUntil(
                LocalDateTime.now().plusMinutes(minutes)
        );

        return reminderLogRepository.save(reminder);
    }
}
