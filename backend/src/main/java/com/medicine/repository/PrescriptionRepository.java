
package com.medicine.repository;

import com.medicine.entity.Prescription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PrescriptionRepository
        extends JpaRepository<Prescription, Long> {

    List<Prescription> findByUser_Id(Long userId);

    Optional<Prescription> findByIdAndUser_Id(
            Long id, Long userId);
}

