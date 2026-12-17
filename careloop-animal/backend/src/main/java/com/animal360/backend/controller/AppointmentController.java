
package com.animal360.backend.controller;

import com.animal360.backend.entity.Clinic;
import com.animal360.backend.service.ClinicService;
import com.animal360.backend.service.VeterinarianService;
import com.animal360.backend.service.DiagnosticServiceService;
import com.animal360.backend.dto.AppointmentStatusRequest;
import java.util.Set;
import java.time.LocalDateTime;
import com.animal360.backend.entity.Appointment;
import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.AppointmentService;
import com.animal360.backend.service.CurrentUserService;
import com.animal360.backend.repository.AnimalRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

private final AppointmentService appointmentService;
private final CurrentUserService currentUserService;
private final AnimalRepository animalRepository;
private final ClinicService clinicService;
private final VeterinarianService veterinarianService;
private final DiagnosticServiceService diagnosticServiceService;

public AppointmentController(
        AppointmentService appointmentService,
        CurrentUserService currentUserService,
        AnimalRepository animalRepository,
        ClinicService clinicService,
        VeterinarianService veterinarianService,
        DiagnosticServiceService diagnosticServiceService) {

    this.appointmentService = appointmentService;
    this.currentUserService = currentUserService;
    this.animalRepository = animalRepository;
    this.clinicService = clinicService;
    this.veterinarianService = veterinarianService;
    this.diagnosticServiceService = diagnosticServiceService;
}

private void validateAppointment(Appointment appointment) {

    Set<String> allowedTypes = Set.of(
            "GENERAL_CHECKUP",
            "VACCINATION",
            "DIAGNOSTIC",
            "FOLLOW_UP",
            "EMERGENCY",
            "CONSULTATION"
    );

    String type = appointment.getAppointmentType();

    if (type == null || !allowedTypes.contains(type)) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid appointment type");
    }

    Clinic clinic = clinicService
            .getClinicById(appointment.getClinicId())
            .filter(c -> "VERIFIED".equals(c.getVerificationStatus()))
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Verified clinic not found"));

    LocalDateTime appointmentDateTime = LocalDateTime.of(
            appointment.getAppointmentDate(),
            appointment.getAppointmentTime()
    );

    if (appointmentDateTime.isBefore(LocalDateTime.now())) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Appointment cannot be scheduled in the past");
    }

    if (clinic.getOpeningTime() != null
            && appointment.getAppointmentTime()
                    .isBefore(clinic.getOpeningTime())) {

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Appointment is before clinic opening time");
    }

    if (clinic.getClosingTime() != null
            && !appointment.getAppointmentTime()
                    .isBefore(clinic.getClosingTime())) {

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Appointment is outside clinic operating hours");
    }


        if ("DIAGNOSTIC".equals(type)) {

            if (appointment.getServiceId() == null
                    || appointment.getVetId() != null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Select a diagnostic service");
            }

            if (!diagnosticServiceService.isServiceAvailableAtClinic(
                    appointment.getServiceId(),
                    appointment.getClinicId())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Diagnostic service is unavailable at this clinic");
            }

        } else {

            if (appointment.getVetId() == null
                    || appointment.getServiceId() != null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Select a veterinarian for this appointment");
            }

            if (!veterinarianService.isVeterinarianAssociatedWithClinic(
                    appointment.getVetId(),
                    appointment.getClinicId())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Veterinarian is not available at this clinic");
            }
        }
    }


    private void checkAnimalAccess(Long animalId) {

        User currentUser = currentUserService.getCurrentUser();

        Animal animal = animalRepository.findById(animalId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND, "Animal not found"));

        if ("OWNER".equals(currentUser.getRole())
                && !animal.getOwnerId().equals(currentUser.getUserId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this animal's appointments");
        }
    }

    // GET ALL APPOINTMENTS - ADMIN ONLY
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<Appointment> getAllAppointments() {
        return appointmentService.getAllAppointments();
    }

    // GET LOGGED-IN VETERINARIAN'S APPOINTMENTS
        @GetMapping("/vet/mine")
        @PreAuthorize("hasRole('VETERINARIAN')")
        public List<Appointment> getMyVeterinarianAppointments() {

        return appointmentService.getMyVeterinarianAppointments();
        }

        // UPDATE ASSIGNED APPOINTMENT STATUS - VETERINARIAN ONLY
        @PutMapping("/vet/{appointmentId}/status")
        @PreAuthorize("hasRole('VETERINARIAN')")
        public Appointment updateVeterinarianAppointmentStatus(
                @PathVariable Long appointmentId,
                @RequestBody AppointmentStatusRequest request) {

        return appointmentService.updateMyAppointmentStatus(
                appointmentId,
                request.status()
        );
        }

    // GET APPOINTMENTS BY ANIMAL
    @GetMapping("/animal/{animalId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<Appointment> getAppointmentsByAnimal(
            @PathVariable Long animalId) {

        checkAnimalAccess(animalId);

        return appointmentService.getAppointmentsByAnimal(animalId);
    }

    // GET APPOINTMENT BY ID
    @GetMapping("/{appointmentId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public Appointment getAppointmentById(
            @PathVariable Long appointmentId) {

        Appointment appointment =
                appointmentService.getAppointmentById(appointmentId);

        checkAnimalAccess(appointment.getAnimalId());

        return appointment;
    }

    // CREATE APPOINTMENT
    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public Appointment createAppointment(
            @RequestBody Appointment appointment) {

        if (appointment.getAnimalId() == null
                || appointment.getClinicId() == null
                || appointment.getAppointmentType() == null
                || appointment.getAppointmentDate() == null
                || appointment.getAppointmentTime() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Animal, clinic, type, date and time are required");
        }

        checkAnimalAccess(appointment.getAnimalId());

        System.out.println("APPOINTMENT TYPE RECEIVED: " + appointment.getAppointmentType());

        appointment.setAppointmentId(null);
        appointment.setStatus("PENDING");

        validateAppointment(appointment);

        appointmentService.checkSlotAvailability(appointment);

        return appointmentService.saveAppointment(appointment);
        }

    // UPDATE APPOINTMENT
    @PutMapping("/{appointmentId}")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
@Transactional
public Appointment updateAppointment(
        @PathVariable Long appointmentId,
        @RequestBody Appointment updatedAppointment) {

    Appointment existing =
            appointmentService.getAppointmentByIdForUpdate(
                    appointmentId);

    checkAnimalAccess(existing.getAnimalId());

    if (!"PENDING".equals(existing.getStatus())
            && !"CONFIRMED".equals(existing.getStatus())) {

        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Only pending or confirmed appointments can be edited."
        );
    }

    if (updatedAppointment.getAppointmentDate() != null) {
        existing.setAppointmentDate(
                updatedAppointment.getAppointmentDate());
    }

    if (updatedAppointment.getAppointmentTime() != null) {
        existing.setAppointmentTime(
                updatedAppointment.getAppointmentTime());
    }

    if (updatedAppointment.getNotes() != null) {
        existing.setNotes(updatedAppointment.getNotes());
    }

    // Allow veterinarian assignment for unassigned appointments
    if (updatedAppointment.getVetId() != null) {

        if (!"PENDING".equals(existing.getStatus())
                || existing.getVetId() != null
                || "DIAGNOSTIC".equals(
                        existing.getAppointmentType())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Veterinarian assignment is not allowed for this appointment"
            );
        }

        existing.setVetId(updatedAppointment.getVetId());
    }

    validateAppointment(existing);

    appointmentService.checkSlotAvailability(
            existing,
            appointmentId
    );

    return appointmentService.saveAppointment(existing);
}

@PutMapping("/{appointmentId}/cancel")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
@Transactional
public ResponseEntity<String> cancelAppointment(
        @PathVariable Long appointmentId) {

    Appointment existing =
            appointmentService.getAppointmentByIdForUpdate(
                    appointmentId);

    checkAnimalAccess(existing.getAnimalId());

    if (!"PENDING".equals(existing.getStatus())
            && !"CONFIRMED".equals(existing.getStatus())) {

        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Only pending or confirmed appointments can be cancelled."
        );
    }

    existing.setStatus("CANCELLED");

    appointmentService.saveAppointment(existing);

    return ResponseEntity.ok(
            "Appointment cancelled successfully"
    );
}

    // DELETE APPOINTMENT - ADMIN ONLY
    @DeleteMapping("/{appointmentId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<String> deleteAppointment(
            @PathVariable Long appointmentId) {

        appointmentService.deleteAppointment(appointmentId);

        return ResponseEntity.ok(
                "Appointment deleted successfully");
    }
}
