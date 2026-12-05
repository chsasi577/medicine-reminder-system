
package com.medicine.controller;

import com.medicine.dto.PrescriptionResponse;
import com.medicine.dto.ExtractedMedicineDraft;
import com.medicine.service.PrescriptionService;
import com.medicine.service.MedicineExtractionService;

import net.sourceforge.tess4j.TesseractException;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/prescriptions")
@CrossOrigin(origins = "${FRONTEND_URL:http://localhost:5173}")
public class PrescriptionController {

    private final PrescriptionService prescriptionService;
    private final MedicineExtractionService medicineExtractionService;

    // Constructor
    public PrescriptionController(
            PrescriptionService prescriptionService,
            MedicineExtractionService medicineExtractionService) {

        this.prescriptionService = prescriptionService;
        this.medicineExtractionService = medicineExtractionService;
    }

    // Upload Prescription
    @PostMapping(
        value = "/{userId}",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @ResponseStatus(HttpStatus.CREATED)
    public PrescriptionResponse uploadPrescription(
            @PathVariable Long userId,
            @RequestParam("file") MultipartFile file)
            throws IOException {

        return prescriptionService.uploadPrescription(file, userId);
    }

    // View Prescriptions
    @GetMapping("/{userId}")
    public List<PrescriptionResponse> getPrescriptions(
            @PathVariable Long userId) {

        return prescriptionService.getPrescriptions(userId);
    }

    // Analyze Prescription Using OCR
    @PostMapping("/{userId}/{prescriptionId}/analyze")
    public Map<String, String> analyzePrescription(
            @PathVariable Long userId,
            @PathVariable Long prescriptionId)
            throws IOException, TesseractException {

        String extractedText =
                prescriptionService.analyzePrescription(
                        prescriptionId, userId);

        return Map.of(
                "message", "Prescription text extracted successfully!",
                "extractedText", extractedText
        );
    }

    // Extract Medicine Details From OCR Text
    @PostMapping("/extract-medicines")
    public ExtractedMedicineDraft extractMedicines(
            @RequestBody Map<String, String> request) {

        String extractedText = request.get("extractedText");

        return medicineExtractionService.extractMedicine(extractedText);
    }

    // Delete Prescription
    @DeleteMapping("/{userId}/{prescriptionId}")
    public Map<String, String> deletePrescription(
            @PathVariable Long userId,
            @PathVariable Long prescriptionId)
            throws IOException {

        prescriptionService.deletePrescription(
                prescriptionId, userId);

        return Map.of(
                "message", "Prescription deleted successfully!"
        );
    }
}
