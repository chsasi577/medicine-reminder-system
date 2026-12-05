
package com.medicine.dto;

import com.medicine.entity.Prescription;
import java.time.LocalDateTime;

public class PrescriptionResponse {

    private Long id;
    private String fileName;
    private String fileType;
    private LocalDateTime uploadedAt;

    public PrescriptionResponse(Prescription prescription) {
        this.id = prescription.getId();
        this.fileName = prescription.getFileName();
        this.fileType = prescription.getFileType();
        this.uploadedAt = prescription.getUploadedAt();
    }

    public Long getId() {
        return id;
    }

    public String getFileName() {
        return fileName;
    }

    public String getFileType() {
        return fileType;
    }

    public LocalDateTime getUploadedAt() {
        return uploadedAt;
    }
}
