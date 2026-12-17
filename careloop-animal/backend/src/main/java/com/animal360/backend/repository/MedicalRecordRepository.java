package com.animal360.backend.repository;

import com.animal360.backend.entity.MedicalRecord;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MedicalRecordRepository
        extends JpaRepository<MedicalRecord, Long> {

    List<MedicalRecord> findByAnimalId(Long animalId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT m
            FROM MedicalRecord m
            WHERE m.recordId = :recordId
            """)
    Optional<MedicalRecord> findByIdForUpdate(
            @Param("recordId") Long recordId);
}