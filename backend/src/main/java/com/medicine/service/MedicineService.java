
package com.medicine.service;

import com.medicine.dto.MedicineRequest;
import com.medicine.dto.MedicineResponse;
import com.medicine.dto.SaveMedicineRequest;

import com.medicine.entity.Medicine;
import com.medicine.entity.MedicineReminder;
import com.medicine.entity.User;

import com.medicine.repository.MedicineRepository;
import com.medicine.repository.MedicineReminderRepository;
import com.medicine.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class MedicineService {

    private final MedicineRepository medicineRepository;
    private final UserRepository userRepository;
    private final MedicineReminderRepository reminderRepository;

    public MedicineService(
            MedicineRepository medicineRepository,
            UserRepository userRepository,
            MedicineReminderRepository reminderRepository) {

        this.medicineRepository = medicineRepository;
        this.userRepository = userRepository;
        this.reminderRepository = reminderRepository;
    }

    // Add Medicine
    @Transactional
    public Medicine addMedicine(MedicineRequest request, Long userId) {

        validateDates(request);

        List<LocalTime> times = getReminderTimes(request);
        validateReminderTimes(times);

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Medicine medicine = new Medicine();

        medicine.setMedicineName(request.getMedicineName());
        medicine.setDosage(request.getDosage());
        medicine.setMedicineType(request.getMedicineType());
        medicine.setStartDate(request.getStartDate());
        medicine.setEndDate(request.getEndDate());
        medicine.setReminderTime(times.get(0));
        medicine.setUser(user);

        Medicine savedMedicine = medicineRepository.save(medicine);

        saveReminderSettings(savedMedicine, times);

        return savedMedicine;
    }

    // Save Medicine Extracted From Prescription
    @Transactional
    public Medicine saveExtractedMedicine(
            SaveMedicineRequest request,
            Long userId) {

        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new IllegalArgumentException(
                    "End date cannot be before start date");
        }

        if (request.getReminderTimes() == null ||
                request.getReminderTimes().isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one reminder time is required");
        }

        validateReminderTimes(request.getReminderTimes());

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Medicine medicine = new Medicine();

        medicine.setMedicineName(request.getMedicineName());
        medicine.setDosage(request.getDosage());
        medicine.setMedicineType(request.getMedicineType());
        medicine.setFrequency(request.getFrequency());
        medicine.setInstructions(request.getInstructions());
        medicine.setStartDate(request.getStartDate());
        medicine.setEndDate(request.getEndDate());
        medicine.setReminderTime(request.getReminderTimes().get(0));
        medicine.setUser(user);

        Medicine savedMedicine = medicineRepository.save(medicine);

        saveReminderSettings(savedMedicine, request.getReminderTimes());

        return savedMedicine;
    }

    // Get all medicines
    @Transactional(readOnly = true)
    public List<MedicineResponse> getMedicines(Long userId) {

        return medicineRepository.findByUser_Id(userId)
                .stream()
                .map(medicine -> {

                    List<LocalTime> reminderTimes =
                            reminderRepository
                                    .findByMedicineAndEnabledTrue(medicine)
                                    .stream()
                                    .map(MedicineReminder::getReminderTime)
                                    .sorted()
                                    .toList();

                    return new MedicineResponse(medicine, reminderTimes);
                })
                .toList();
    }

    // Delete Medicine and associated reminders
    @Transactional
    public void deleteMedicine(Long medicineId, Long userId) {

        Medicine medicine = medicineRepository
                .findByIdAndUser_Id(medicineId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Medicine not found"));

        reminderRepository.deleteByMedicine(medicine);
        medicineRepository.delete(medicine);
    }

    // Update Medicine and reminder times
    @Transactional
    public Medicine updateMedicine(
            Long medicineId,
            MedicineRequest request,
            Long userId) {

        validateDates(request);

        List<LocalTime> times = getReminderTimes(request);
        validateReminderTimes(times);

        Medicine medicine = medicineRepository
                .findByIdAndUser_Id(medicineId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Medicine not found"));

        medicine.setMedicineName(request.getMedicineName());
        medicine.setDosage(request.getDosage());
        medicine.setMedicineType(request.getMedicineType());
        medicine.setStartDate(request.getStartDate());
        medicine.setEndDate(request.getEndDate());
        medicine.setReminderTime(times.get(0));

        medicineRepository.save(medicine);

        List<MedicineReminder> oldReminders =
                reminderRepository.findByMedicineAndEnabledTrue(medicine);

        for (MedicineReminder oldReminder : oldReminders) {
            oldReminder.setEnabled(false);
        }

        reminderRepository.saveAll(oldReminders);

        saveReminderSettings(medicine, times);

        return medicine;
    }

    // Get reminder times from the request
    private List<LocalTime> getReminderTimes(MedicineRequest request) {

        if (request.getReminderTimes() != null &&
                !request.getReminderTimes().isEmpty()) {
            return request.getReminderTimes().stream().sorted().toList();
        }

        if (request.getReminderTime() == null) {
            throw new IllegalArgumentException(
                    "At least one reminder time is required");
        }

        return List.of(request.getReminderTime());
    }

    // Check reminder times
    private void validateReminderTimes(List<LocalTime> times) {

        if (times == null || times.isEmpty() || times.contains(null)) {
            throw new IllegalArgumentException(
                    "At least one valid reminder time is required");
        }

        Set<LocalTime> uniqueTimes = new HashSet<>(times);

        if (uniqueTimes.size() != times.size()) {
            throw new IllegalArgumentException(
                    "Reminder times must be unique");
        }
    }

    // Save active reminder settings
    private void saveReminderSettings(
            Medicine medicine,
            List<LocalTime> times) {

        for (LocalTime time : times) {

            MedicineReminder reminder = new MedicineReminder();

            reminder.setMedicine(medicine);
            reminder.setReminderTime(time);
            reminder.setEnabled(true);

            reminderRepository.save(reminder);
        }
    }

    // Validate medicine dates
    private void validateDates(MedicineRequest request) {

        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new IllegalArgumentException(
                    "End date cannot be before start date");
        }
    }
}
