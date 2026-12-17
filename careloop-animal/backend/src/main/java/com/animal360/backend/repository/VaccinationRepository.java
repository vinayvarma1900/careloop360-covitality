package com.animal360.backend.repository;

import com.animal360.backend.entity.Vaccination;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface VaccinationRepository
        extends JpaRepository<Vaccination, Long> {

    // Existing patient vaccination history
    List<Vaccination> findByAnimalId(Long animalId);

    // Patient vaccination history ordered by date
    List<Vaccination>
        findByAnimalIdOrderByAdministeredDateDescVaccinationIdDesc(
            Long animalId
        );

    // Vaccinations associated with an appointment
    List<Vaccination> findByAppointmentId(Long appointmentId);

    // Vaccinations issued by a veterinarian
    List<Vaccination> findByAdministeredBy(Long administeredBy);

    // Lock vaccination during correction or deletion
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT v FROM Vaccination v
        WHERE v.vaccinationId = :vaccinationId
        """)
    Optional<Vaccination> findByIdForUpdate(
            @Param("vaccinationId") Long vaccinationId
    );
}