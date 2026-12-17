package com.animal360.backend.repository;

import com.animal360.backend.entity.Appointment;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository
        extends JpaRepository<Appointment, Long> {

    List<Appointment> findByAnimalId(Long animalId);

    List<Appointment> findByClinicId(Long clinicId);

    List<Appointment> findByVetId(Long vetId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT a FROM Appointment a
            WHERE a.appointmentId = :appointmentId
            """)
    Optional<Appointment> findByIdForUpdate(
            @Param("appointmentId") Long appointmentId
    );

    boolean existsByClinicIdAndAppointmentDateAndAppointmentTimeAndStatusNot(
            Long clinicId,
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            String status
    );

    boolean existsByClinicIdAndAppointmentDateAndAppointmentTimeAndAppointmentIdNotAndStatusNot(
            Long clinicId,
            LocalDate appointmentDate,
            LocalTime appointmentTime,
            Long appointmentId,
            String status
    );
}