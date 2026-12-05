
package com.medicine.repository;

import com.medicine.entity.ReminderLog;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReminderLogRepository
        extends JpaRepository<ReminderLog, Long> {

    List<ReminderLog> findByReminderDate(LocalDate date);

    List<ReminderLog> findByReminderDateAndStatus(
            LocalDate date,
            String status
    );

    Optional<ReminderLog>
    findByMedicine_IdAndReminderDateAndReminderTime(
            Long medicineId,
            LocalDate date,
            LocalTime time
    );

    List<ReminderLog> findByMedicine_Id(Long medicineId);

    List<ReminderLog> findByMedicine_User_IdAndReminderDate(
            Long userId,
            LocalDate date
    );

    Optional<ReminderLog> findByIdAndMedicine_User_Id(
            Long reminderId,
            Long userId
    );

    List<ReminderLog>
    findByMedicine_User_IdOrderByReminderDateDescReminderTimeDesc(
            Long userId
    );

    // Find reminders due but not yet notified
    List<ReminderLog>
    findByReminderDateAndReminderTimeLessThanEqualAndStatusAndNotifiedAtIsNull(
            LocalDate date,
            LocalTime currentTime,
            String status
    );

    // Find pending reminders whose alarm time has arrived
    List<ReminderLog> findByReminderDateAndReminderTimeLessThanEqualAndStatus(
            LocalDate date,
            LocalTime currentTime,
            String status
    );

    // Find pending reminders whose snooze period has expired
    List<ReminderLog> findByStatusAndSnoozedUntilLessThanEqual(
            String status,
            LocalDateTime currentTime
    );
}
