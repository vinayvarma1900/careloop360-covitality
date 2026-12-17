package com.animal360.backend.repository;

import com.animal360.backend.entity.ClinicVeterinarian;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClinicVeterinarianRepository
        extends JpaRepository<ClinicVeterinarian, Long> {

    List<ClinicVeterinarian> findByClinicId(Long clinicId);

    List<ClinicVeterinarian> findByVetId(Long vetId);

    boolean existsByClinicIdAndVetId(
            Long clinicId,
            Long vetId
    );
}