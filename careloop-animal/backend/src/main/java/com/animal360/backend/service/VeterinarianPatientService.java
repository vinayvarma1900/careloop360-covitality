
package com.animal360.backend.service;

import com.animal360.backend.dto.VeterinarianPatientResponse;
import com.animal360.backend.entity.Appointment;
import com.animal360.backend.repository.AnimalRepository;
import com.animal360.backend.dto.VeterinarianPatientDetailsResponse;
import com.animal360.backend.entity.Animal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
public class VeterinarianPatientService {

    private final AppointmentService appointmentService;
    private final AnimalRepository animalRepository;
    private static final long HEALTH_PASSPORT_ACCESS_DAYS = 90;
    private static final long CONFIRMED_ACCESS_DAYS = 7;

private static final ZoneId APPOINTMENT_ZONE =
        ZoneId.of("Asia/Kolkata");

    public VeterinarianPatientService(
            AppointmentService appointmentService,
            AnimalRepository animalRepository) {

        this.appointmentService = appointmentService;
        this.animalRepository = animalRepository;
    }

    // Assigned patients, excluding cancelled-only patients
    @Transactional(readOnly = true)
    public List<VeterinarianPatientResponse> getMyPatients() {

        return loadPatients(false);
    }

    // Historical patient identities
    @Transactional(readOnly = true)
    public List<VeterinarianPatientResponse> getMyHistoricalPatients() {

        return loadPatients(true);
    }

    // Check whether the patient is assigned to the current veterinarian
    @Transactional(readOnly = true)
    public boolean hasPatientAccess(Long animalId) {

        if (animalId == null || animalId <= 0) {
            return false;
        }

        return appointmentService.getMyVeterinarianAppointments()
                .stream()
                .filter(Objects::nonNull)
                .anyMatch(appointment ->
                        Objects.equals(
                                appointment.getAnimalId(),
                                animalId
                        ) &&
                        List.of(
                                "PENDING",
                                "CONFIRMED",
                                "COMPLETED"
                        ).contains(
                                String.valueOf(appointment.getStatus())
                        )
                );
    }

    // Enforce patient-specific access
    @Transactional(readOnly = true)
    public void requirePatientAccess(Long animalId) {

        if (!hasPatientAccess(animalId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not authorized to access this patient."
            );
        }
    }


// Check medical information access separately
// from basic patient profile access

@Transactional(readOnly = true)
public boolean hasHealthPassportAccess(Long animalId) {

    if (animalId == null || animalId <= 0) {
        return false;
    }

    Instant now = Instant.now();

    return appointmentService
            .getMyVeterinarianAppointments()
            .stream()
            .filter(Objects::nonNull)
            .filter(appointment ->
                    Objects.equals(
                            appointment.getAnimalId(),
                            animalId
                    ))
            .anyMatch(appointment -> {

                String status = appointment.getStatus();

                // CONFIRMED: access until scheduled visit + 7 days
                if ("CONFIRMED".equals(status)) {

                    if (appointment.getAppointmentDate() == null ||
                            appointment.getAppointmentTime() == null) {
                        return false;
                    }

                    Instant expiresAt = LocalDateTime.of(
                                    appointment.getAppointmentDate(),
                                    appointment.getAppointmentTime()
                            )
                            .atZone(APPOINTMENT_ZONE)
                            .plusDays(CONFIRMED_ACCESS_DAYS)
                            .toInstant();

                    return now.isBefore(expiresAt);
                }

                // COMPLETED: access for 90 days after completion
                if ("COMPLETED".equals(status)) {

                    Instant completedAt =
                            appointment.getCompletedAt();

                    if (completedAt == null ||
                            completedAt.isAfter(now)) {
                        return false;
                    }

                    Instant expiresAt = completedAt.plus(
                            HEALTH_PASSPORT_ACCESS_DAYS,
                            ChronoUnit.DAYS
                    );

                    return now.isBefore(expiresAt);
                }

                // All other statuses are denied
                return false;
            });
}


// Enforce Health Passport authorization
@Transactional(readOnly = true)
public void requireHealthPassportAccess(Long animalId) {

    if (!hasHealthPassportAccess(animalId)) {

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You are not authorized to access "
                        + "this patient's Health Passport."
        );
    }
}


@Transactional(readOnly = true)
public VeterinarianPatientDetailsResponse getMyPatientDetails(
        Long animalId) {

    requirePatientAccess(animalId);

    Animal animal = animalRepository.findById(animalId)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Patient not found."
            ));

    List<Appointment> patientAppointments =
            appointmentService.getMyVeterinarianAppointments()
                    .stream()
                    .filter(Objects::nonNull)
                    .filter(appointment ->
                            Objects.equals(
                                    appointment.getAnimalId(),
                                    animalId
                            ))
                    .toList();

    return new VeterinarianPatientDetailsResponse(
            animal.getAnimalId(),
            animal.getAnimalName(),
            animal.getSpeciesId(),
            animal.getBreed(),
            animal.getDateOfBirth(),
            animal.getGender(),

            (long) patientAppointments.size(),

            patientAppointments.stream()
                    .filter(a -> "PENDING".equals(a.getStatus()))
                    .count(),

            patientAppointments.stream()
                    .filter(a -> "CONFIRMED".equals(a.getStatus()))
                    .count(),

            patientAppointments.stream()
                    .filter(a -> "COMPLETED".equals(a.getStatus()))
                    .count(),

            patientAppointments.stream()
                    .filter(a -> "CANCELLED".equals(a.getStatus()))
                    .count()
    );
}


    // Shared patient retrieval logic
    private List<VeterinarianPatientResponse> loadPatients(
            boolean includeCancelled) {

        List<Appointment> appointments =
                appointmentService.getMyVeterinarianAppointments();

        List<Long> animalIds = appointments.stream()
                .filter(appointment -> appointment != null)
                .filter(appointment ->
                        includeCancelled ||
                        !"CANCELLED".equals(appointment.getStatus()))
                .map(appointment -> appointment.getAnimalId())
                .filter(animalId -> animalId != null)
                .distinct()
                .toList();

        return animalRepository.findAllById(animalIds)
                .stream()
                .map(animal -> new VeterinarianPatientResponse(
                        animal.getAnimalId(),
                        animal.getAnimalName(),
                        animal.getSpeciesId(),
                        animal.getBreed(),
                        animal.getDateOfBirth(),
                        animal.getGender()
                ))
                .toList();
    }
}
