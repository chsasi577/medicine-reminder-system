
package com.medicine.repository;

import com.medicine.entity.Medicine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MedicineRepository extends JpaRepository<Medicine, Long> {

    List<Medicine> findByUser_Id(Long userId);

    Optional<Medicine> findByIdAndUser_Id(Long id, Long userId);
}
