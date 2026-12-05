
package com.medicine.dto;

import com.medicine.entity.Medicine;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public class MedicineResponse {

    private Long id;
    private String medicineName;
    private String dosage;
    private String medicineType;
    private String frequency;
    private String instructions;
    private LocalDate startDate;
    private LocalDate endDate;
    private LocalTime reminderTime;
    private List<LocalTime> reminderTimes;

    public MedicineResponse(
            Medicine medicine,
            List<LocalTime> reminderTimes) {

        this.id = medicine.getId();
        this.medicineName = medicine.getMedicineName();
        this.dosage = medicine.getDosage();
        this.medicineType = medicine.getMedicineType();
        this.frequency = medicine.getFrequency();
        this.instructions = medicine.getInstructions();
        this.startDate = medicine.getStartDate();
        this.endDate = medicine.getEndDate();
        this.reminderTime = medicine.getReminderTime();
        this.reminderTimes = reminderTimes;
    }

    public Long getId() {
        return id;
    }

    public String getMedicineName() {
        return medicineName;
    }

    public String getDosage() {
        return dosage;
    }

    public String getMedicineType() {
        return medicineType;
    }

    public String getFrequency() {
        return frequency;
    }

    public String getInstructions() {
        return instructions;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public LocalTime getReminderTime() {
        return reminderTime;
    }

    public List<LocalTime> getReminderTimes() {
        return reminderTimes;
    }
}
