
package com.animal360.backend.repository;

import com.animal360.backend.entity.Prescription;
import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PrescriptionRepository
        extends JpaRepository<Prescription, Long> {

    List<Prescription>
            findByAnimalIdOrderByStartDateDescPrescriptionIdDesc(
                    Long animalId);

    List<Prescription>
            findByMedicalRecordIdOrderByStartDateDescPrescriptionIdDesc(
                    Long medicalRecordId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT p FROM Prescription p
            WHERE p.prescriptionId = :prescriptionId
            """)
    Optional<Prescription> findByIdForUpdate(
            @Param("prescriptionId") Long prescriptionId);
}
