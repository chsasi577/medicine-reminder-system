
package com.medicine.service;

import com.medicine.dto.PrescriptionResponse;
import com.medicine.entity.Prescription;
import com.medicine.entity.User;
import com.medicine.repository.PrescriptionRepository;
import com.medicine.repository.UserRepository;

import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.TesseractException;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class PrescriptionService {

    private final PrescriptionRepository prescriptionRepository;
    private final UserRepository userRepository;

    private final Path uploadDirectory =
            Paths.get("uploads", "prescriptions")
                    .toAbsolutePath().normalize();

    private static final Set<String> ALLOWED_EXTENSIONS =
            Set.of("pdf", "jpg", "jpeg", "png");

    public PrescriptionService(
            PrescriptionRepository prescriptionRepository,
            UserRepository userRepository) {

        this.prescriptionRepository = prescriptionRepository;
        this.userRepository = userRepository;
    }

    // Upload Prescription
    @Transactional
    public PrescriptionResponse uploadPrescription(
            MultipartFile file, Long userId) throws IOException {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Please select a prescription file");
        }

        String originalName = file.getOriginalFilename();

        if (originalName == null || originalName.isBlank()
                || !originalName.contains(".")) {
            throw new IllegalArgumentException("Invalid file name");
        }

        String extension = originalName.substring(
                originalName.lastIndexOf('.') + 1
        ).toLowerCase();

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException(
                    "Only PDF, JPG and PNG files are allowed");
        }

        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException(
                    "File size must not exceed 5 MB");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Files.createDirectories(uploadDirectory);

        String storedName = UUID.randomUUID() + "." + extension;

        Path destination = uploadDirectory.resolve(storedName);

        Files.copy(
                file.getInputStream(),
                destination,
                StandardCopyOption.REPLACE_EXISTING
        );

        Prescription prescription = new Prescription();

        prescription.setFileName(originalName);
        prescription.setFileType(extension);
        prescription.setFilePath(storedName);
        prescription.setUser(user);

        try {
            Prescription saved =
                    prescriptionRepository.save(prescription);

            return new PrescriptionResponse(saved);

        } catch (RuntimeException exception) {
            Files.deleteIfExists(destination);
            throw exception;
        }
    }

    // View Prescriptions
    @Transactional(readOnly = true)
    public List<PrescriptionResponse> getPrescriptions(Long userId) {

        return prescriptionRepository.findByUser_Id(userId)
                .stream()
                .map(PrescriptionResponse::new)
                .toList();
    }

    // Analyze Prescription Using OCR
    @Transactional(readOnly = true)
    public String analyzePrescription(
            Long prescriptionId, Long userId)
            throws IOException, TesseractException {

        Prescription prescription = prescriptionRepository
                .findByIdAndUser_Id(prescriptionId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Prescription not found"));

        Path filePath = uploadDirectory
                .resolve(prescription.getFilePath())
                .normalize();

        if (!filePath.startsWith(uploadDirectory)
                || !Files.isRegularFile(filePath)) {
            throw new IllegalArgumentException(
                    "Prescription file not found");
        }

        Tesseract tesseract = new Tesseract();

        // Change this path if Tesseract is installed elsewhere.
        tesseract.setDatapath(
                "C:\\Program Files\\Tesseract-OCR\\tessdata"
        );

        tesseract.setLanguage("eng");

        StringBuilder extractedText = new StringBuilder();

        if (prescription.getFileType().equals("pdf")) {

            try (PDDocument document =
                         Loader.loadPDF(filePath.toFile())) {

                if (document.getNumberOfPages() > 10) {
                    throw new IllegalArgumentException(
                            "PDF cannot contain more than 10 pages");
                }

                PDFRenderer renderer = new PDFRenderer(document);

                for (int page = 0;
                     page < document.getNumberOfPages(); page++) {

                    BufferedImage image =
                            renderer.renderImageWithDPI(page, 200);

                    String pageText = tesseract.doOCR(image);

                    extractedText.append(pageText)
                            .append("\n");
                }
            }

        } else {

            BufferedImage image =
                    ImageIO.read(filePath.toFile());

            if (image == null) {
                throw new IllegalArgumentException(
                        "Unable to read prescription image");
            }

            extractedText.append(tesseract.doOCR(image));
        }

        String result = extractedText.toString().trim();

        if (result.isEmpty()) {
            throw new IllegalArgumentException(
                    "No readable text found in prescription");
        }

        return result;
    }

    // Delete Prescription
    @Transactional
    public void deletePrescription(
            Long prescriptionId, Long userId) throws IOException {

        Prescription prescription = prescriptionRepository
                .findByIdAndUser_Id(prescriptionId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Prescription not found"));

        Path file = uploadDirectory
                .resolve(prescription.getFilePath())
                .normalize();

        if (!file.startsWith(uploadDirectory)) {
            throw new IllegalArgumentException("Invalid file path");
        }

        Files.deleteIfExists(file);

        prescriptionRepository.delete(prescription);
    }
}
