
package com.animal360.backend.service;

import com.animal360.backend.entity.Appointment;
import com.animal360.backend.entity.Veterinarian;
import com.animal360.backend.entity.User;
import com.animal360.backend.repository.AppointmentRepository;
import com.animal360.backend.repository.VeterinarianRepository;

import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.util.Objects;
import java.util.List;
import java.time.LocalDateTime;
import java.time.Instant;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final VeterinarianRepository veterinarianRepository;
    private final CurrentUserService currentUserService;

    public AppointmentService(
            AppointmentRepository appointmentRepository,
            VeterinarianRepository veterinarianRepository,
            CurrentUserService currentUserService) {

        this.appointmentRepository = appointmentRepository;
        this.veterinarianRepository = veterinarianRepository;
        this.currentUserService = currentUserService;
    }

    public List<Appointment> getAllAppointments() {
        return appointmentRepository.findAll();
    }

    public List<Appointment> getAppointmentsByAnimal(Long animalId) {
        return appointmentRepository.findByAnimalId(animalId);
    }

    // Retrieve the authenticated veterinarian's appointments
    public List<Appointment> getMyVeterinarianAppointments() {

        User currentUser = currentUserService.getCurrentUser();

        if (!"VETERINARIAN".equals(
                String.valueOf(currentUser.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Veterinarian access required."
            );
        }

        Veterinarian veterinarian = veterinarianRepository
                .findByUserId(currentUser.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Veterinarian profile not found."
                ));

        return appointmentRepository.findByVetId(
                veterinarian.getVetId()
        );
    }

    // Secure appointment status update
    @Transactional
    public Appointment updateMyAppointmentStatus(
            Long appointmentId,
            String newStatus) {

        User currentUser = currentUserService.getCurrentUser();

        if (!"VETERINARIAN".equals(
                String.valueOf(currentUser.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Veterinarian access required."
            );
        }

        Veterinarian veterinarian = veterinarianRepository
                .findByUserId(currentUser.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Veterinarian profile not found."
                ));

        Appointment appointment = appointmentRepository
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found."
                ));

        if (!Objects.equals(
                appointment.getVetId(),
                veterinarian.getVetId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This appointment is not assigned to you."
            );
        }

        validateStatusTransition(
                appointment.getStatus(),
                newStatus
        );

        // Validate and record actual completion time
        if ("COMPLETED".equals(newStatus)) {

            LocalDateTime appointmentDateTime =
                    LocalDateTime.of(
                            appointment.getAppointmentDate(),
                            appointment.getAppointmentTime()
                    );

            if (appointmentDateTime.isAfter(LocalDateTime.now())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A future appointment cannot be completed."
                );
            }

            // Server-generated completion timestamp
            appointment.setCompletedAt(Instant.now());

        } else {

            // Non-completed appointments must not have
            // a completion timestamp
            appointment.setCompletedAt(null);
        }

        appointment.setStatus(newStatus);

        return appointmentRepository.save(appointment);
    }

    // Validate allowed appointment status transitions
    private void validateStatusTransition(
            String currentStatus,
            String newStatus) {

        if (newStatus == null ||
                !List.of(
                        "CONFIRMED",
                        "COMPLETED",
                        "CANCELLED"
                ).contains(newStatus)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid appointment status."
            );
        }

        boolean allowed =
                ("PENDING".equals(currentStatus)
                        && ("CONFIRMED".equals(newStatus)
                        || "CANCELLED".equals(newStatus)))

                || ("CONFIRMED".equals(currentStatus)
                        && ("COMPLETED".equals(newStatus)
                        || "CANCELLED".equals(newStatus)));

        if (!allowed) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot change appointment status from "
                            + currentStatus
                            + " to "
                            + newStatus
            );
        }
    }

    public Appointment getAppointmentById(Long appointmentId) {

        return appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found: " + appointmentId
                ));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Appointment getAppointmentByIdForUpdate(
            Long appointmentId) {

        return appointmentRepository
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found: " + appointmentId
                ));
    }

    public void checkSlotAvailability(Appointment appointment) {

        boolean alreadyBooked =
                appointmentRepository
                        .existsByClinicIdAndAppointmentDateAndAppointmentTimeAndStatusNot(
                                appointment.getClinicId(),
                                appointment.getAppointmentDate(),
                                appointment.getAppointmentTime(),
                                "CANCELLED"
                        );

        if (alreadyBooked) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This appointment slot is already booked. Please choose another time."
            );
        }
    }

    public void checkSlotAvailability(
            Appointment appointment,
            Long excludedAppointmentId) {

        boolean alreadyBooked =
                appointmentRepository
                        .existsByClinicIdAndAppointmentDateAndAppointmentTimeAndAppointmentIdNotAndStatusNot(
                                appointment.getClinicId(),
                                appointment.getAppointmentDate(),
                                appointment.getAppointmentTime(),
                                excludedAppointmentId,
                                "CANCELLED"
                        );

        if (alreadyBooked) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This appointment slot is already booked. Please choose another time."
            );
        }
    }

    public Appointment saveAppointment(Appointment appointment) {
        return appointmentRepository.save(appointment);
    }

    public void deleteAppointment(Long appointmentId) {

        Appointment appointment =
                getAppointmentById(appointmentId);

        appointmentRepository.delete(appointment);
    }
}
