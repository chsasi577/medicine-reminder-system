
package com.medicine.repository;

import com.medicine.entity.Medicine;
import com.medicine.entity.MedicineReminder;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MedicineReminderRepository
        extends JpaRepository<MedicineReminder, Long> {

    // Find all reminders belonging to a medicine
    List<MedicineReminder> findByMedicine(Medicine medicine);

    // Find enabled reminders for a medicine
    List<MedicineReminder> findByMedicineAndEnabledTrue(
            Medicine medicine
    );

    // Delete all reminders belonging to a medicine
    void deleteByMedicine(Medicine medicine);
}
