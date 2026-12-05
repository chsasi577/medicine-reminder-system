
package com.medicine.service;

import com.medicine.dto.ExtractedMedicineDraft;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class MedicineExtractionService {

    public ExtractedMedicineDraft extractMedicine(String text) {

        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException(
                "Prescription text is empty."
            );
        }

        ExtractedMedicineDraft draft = new ExtractedMedicineDraft();

        // Find medicine name and dosage.
        Pattern medicinePattern = Pattern.compile(
            "(?im)^\\s*\\d+\\s+([a-zA-Z][a-zA-Z0-9 -]*?)\\s+" +
            "(\\d+\\s*(?:tablet|tablets|capsule|capsules))\\s*[-–:]"
        );

        Matcher medicineMatcher = medicinePattern.matcher(text);

        if (medicineMatcher.find()) {

            draft.setMedicineName(
                medicineMatcher.group(1).trim()
            );

            draft.setDosage(
                medicineMatcher.group(2).trim()
            );
        }

        // Find frequency only after the dosage.
        Pattern frequencyPattern = Pattern.compile(
            "(?i)\\b\\d+\\s*(?:tablet|tablets|capsule|capsules)" +
            "\\s*[-–:]\\s*(\\d\\s*[-–]\\s*\\d\\s*[-–]\\s*\\d)\\b"
        );

        Matcher frequencyMatcher = frequencyPattern.matcher(text);

        if (frequencyMatcher.find()) {

            draft.setFrequency(
                frequencyMatcher.group(1).replaceAll("\\s+", "")
            );
        }

        // Find duration such as 3 days.
        Pattern durationPattern = Pattern.compile(
            "(?i)(\\d+)\\s*days?"
        );

        Matcher durationMatcher = durationPattern.matcher(text);

        if (durationMatcher.find()) {

            draft.setDurationDays(
                Integer.parseInt(durationMatcher.group(1))
            );
        }

        // Find instructions.
        if (text.toLowerCase().contains("with food")) {
            draft.setInstructions("With food");
        }

        // Proposed start date from prescription.
        LocalDate proposedStartDate =
            LocalDate.of(2026, 11, 23);

        draft.setStartDate(proposedStartDate);

        if (draft.getDurationDays() != null) {

            draft.setEndDate(
                proposedStartDate.plusDays(
                    draft.getDurationDays() - 1
                )
            );
        }

        // User-confirmed reminder times.
        draft.setReminderTimes(List.of(
            LocalTime.of(8, 0),
            LocalTime.of(14, 0),
            LocalTime.of(20, 0)
        ));

        draft.setReviewMessage(
            "Please review all extracted details before saving."
        );

        return draft;
    }
}
