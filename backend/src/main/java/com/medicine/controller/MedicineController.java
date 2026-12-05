
package com.medicine.controller;

import com.medicine.dto.MedicineRequest;
import com.medicine.dto.MedicineResponse;
import com.medicine.dto.SaveMedicineRequest;

import com.medicine.entity.Medicine;
import com.medicine.service.MedicineService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/medicines")
@CrossOrigin(origins = "${FRONTEND_URL:http://localhost:5173}")
public class MedicineController {

    private final MedicineService medicineService;

    public MedicineController(MedicineService medicineService) {
        this.medicineService = medicineService;
    }

    // Add Medicine
    @PostMapping("/{userId}")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addMedicine(
            @PathVariable Long userId,
            @Valid @RequestBody MedicineRequest request) {

        Medicine medicine = medicineService.addMedicine(request, userId);

        return Map.of(
                "message", "Medicine added successfully!",
                "medicineId", medicine.getId()
        );
    }

    // Save Medicine Extracted From Prescription
    @PostMapping("/{userId}/from-prescription")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> saveExtractedMedicine(
            @PathVariable Long userId,
            @Valid @RequestBody SaveMedicineRequest request) {

        Medicine medicine =
                medicineService.saveExtractedMedicine(request, userId);

        return Map.of(
                "message", "Medicine and reminders saved successfully!",
                "medicineId", medicine.getId(),
                "reminderTimes", request.getReminderTimes()
        );
    }

    // View Medicines
    @GetMapping("/{userId}")
    public List<MedicineResponse> getMedicines(
            @PathVariable Long userId) {

        return medicineService.getMedicines(userId);
    }

    // Delete Medicine
    @DeleteMapping("/{userId}/{medicineId}")
    public Map<String, String> deleteMedicine(
            @PathVariable Long userId,
            @PathVariable Long medicineId) {

        medicineService.deleteMedicine(medicineId, userId);

        return Map.of(
                "message", "Medicine deleted successfully!"
        );
    }

    // Update Medicine
    @PutMapping("/{userId}/{medicineId}")
    public Map<String, Object> updateMedicine(
            @PathVariable Long userId,
            @PathVariable Long medicineId,
            @Valid @RequestBody MedicineRequest request) {

        Medicine medicine = medicineService.updateMedicine(
                medicineId, request, userId);

        return Map.of(
                "message", "Medicine updated successfully!",
                "medicineId", medicine.getId()
        );
    }
}
