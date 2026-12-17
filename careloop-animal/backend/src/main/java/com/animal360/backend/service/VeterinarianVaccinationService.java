package com.animal360.backend.service;

import com.animal360.backend.dto.ClinicalVaccinationRequest;
import com.animal360.backend.entity.Appointment;
import com.animal360.backend.entity.User;
import com.animal360.backend.entity.Vaccination;
import com.animal360.backend.entity.VaccinationAudit;
import com.animal360.backend.entity.Veterinarian;

import com.animal360.backend.repository.VaccinationRepository;
import com.animal360.backend.repository.VaccinationAuditRepository;
import com.animal360.backend.repository.VeterinarianRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class VeterinarianVaccinationService {

    private static final ZoneId CLINIC_ZONE =
            ZoneId.of("Asia/Kolkata");

    private final VaccinationRepository vaccinationRepository;
    private final VaccinationAuditRepository auditRepository;
    private final VeterinarianRepository veterinarianRepository;
    private final CurrentUserService currentUserService;
    private final AppointmentService appointmentService;
    private final VeterinarianPatientService patientService;

    public VeterinarianVaccinationService(
            VaccinationRepository vaccinationRepository,
            VaccinationAuditRepository auditRepository,
            VeterinarianRepository veterinarianRepository,
            CurrentUserService currentUserService,
            AppointmentService appointmentService,
            VeterinarianPatientService patientService) {

        this.vaccinationRepository = vaccinationRepository;
        this.auditRepository = auditRepository;
        this.veterinarianRepository = veterinarianRepository;
        this.currentUserService = currentUserService;
        this.appointmentService = appointmentService;
        this.patientService = patientService;
    }

    // CREATE CLINICAL VACCINATION
    @Transactional
    public Vaccination createVaccination(
            Long appointmentId,
            ClinicalVaccinationRequest request) {

        validateId(appointmentId, "Appointment");

        User user = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(user);

        Appointment appointment =
                appointmentService.getAppointmentByIdForUpdate(
                        appointmentId
                );

        requireEligibleAppointment(
                appointment,
                veterinarian.getVetId()
        );

        validateRequest(request, appointment, false);

        Vaccination vaccination = new Vaccination();

        vaccination.setAnimalId(
                appointment.getAnimalId()
        );

        vaccination.setAppointmentId(
                appointment.getAppointmentId()
        );

        vaccination.setAdministeredBy(
                veterinarian.getVetId()
        );

        applyRequest(vaccination, request);

        Vaccination saved =
                vaccinationRepository.saveAndFlush(vaccination);

        auditRepository.saveAndFlush(
                new VaccinationAudit(
                        saved.getVaccinationId(),
                        user.getUserId(),
                        "CREATE",
                        null,
                        snapshot(saved),
                        normalizeOptional(request.changeReason())
                )
        );

        return saved;
    }

    // CORRECT CLINICAL VACCINATION
    @Transactional
    public Vaccination updateVaccination(
            Long appointmentId,
            Long vaccinationId,
            ClinicalVaccinationRequest request) {

        validateId(appointmentId, "Appointment");
        validateId(vaccinationId, "Vaccination");

        User user = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(user);

        // Always lock appointment before vaccination
        Appointment appointment =
                appointmentService.getAppointmentByIdForUpdate(
                        appointmentId
                );

        requireEligibleAppointment(
                appointment,
                veterinarian.getVetId()
        );

        Vaccination vaccination = vaccinationRepository
                .findByIdForUpdate(vaccinationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vaccination not found"
                ));

        requireClinicalAssociation(
                vaccination,
                appointment,
                veterinarian.getVetId()
        );

        validateRequest(request, appointment, true);

        Map<String, Object> previousData =
                snapshot(vaccination);

        applyRequest(vaccination, request);

        Map<String, Object> newData =
                snapshot(vaccination);

        // Do not create an audit entry for unchanged data
        if (previousData.equals(newData)) {
            return vaccination;
        }

        Vaccination saved =
                vaccinationRepository.saveAndFlush(vaccination);

        auditRepository.saveAndFlush(
                new VaccinationAudit(
                        saved.getVaccinationId(),
                        user.getUserId(),
                        "UPDATE",
                        previousData,
                        snapshot(saved),
                        normalizeOptional(request.changeReason())
                )
        );

        return saved;
    }

    // GET PATIENT VACCINATION HISTORY
    @Transactional(readOnly = true)
    public List<Vaccination> getVaccinationsByAnimalId(
            Long animalId) {

        validateId(animalId, "Animal");

        User user = currentUserService.getCurrentUser();

        requireVerifiedVeterinarian(user);

        patientService.requireHealthPassportAccess(animalId);

        return vaccinationRepository
                .findByAnimalIdOrderByAdministeredDateDescVaccinationIdDesc(
                        animalId
                );
    }

    // GET VACCINATION AUDIT HISTORY
    @Transactional(readOnly = true)
    public List<VaccinationAudit> getVaccinationAudit(
            Long vaccinationId) {

        validateId(vaccinationId, "Vaccination");

        User user = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(user);

        Vaccination vaccination = vaccinationRepository
                .findById(vaccinationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vaccination not found"
                ));

        if (vaccination.getAppointmentId() == null ||
                vaccination.getAdministeredBy() == null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Personal vaccinations have no clinical audit access"
            );
        }

        if (!Objects.equals(
                vaccination.getAdministeredBy(),
                veterinarian.getVetId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access another veterinarian's audit"
            );
        }

        Appointment appointment =
                appointmentService.getAppointmentById(
                        vaccination.getAppointmentId()
                );

        requireEligibleAppointment(
                appointment,
                veterinarian.getVetId()
        );

        requireClinicalAssociation(
                vaccination,
                appointment,
                veterinarian.getVetId()
        );

        return auditRepository
                .findByVaccinationIdOrderByAuditIdAsc(
                        vaccinationId
                );
    }

    // VERIFY CURRENT VETERINARIAN
    private Veterinarian requireVerifiedVeterinarian(
            User user) {

        if (!"VETERINARIAN".equals(
                String.valueOf(user.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Veterinarian access required"
            );
        }

        Veterinarian veterinarian = veterinarianRepository
                .findByUserId(user.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Veterinarian profile not found"
                ));

        if (!"VERIFIED".equals(
                String.valueOf(
                        veterinarian.getVerificationStatus()
                ))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Verified veterinarian account required"
            );
        }

        return veterinarian;
    }

    // VALIDATE APPOINTMENT ELIGIBILITY
    private void requireEligibleAppointment(
            Appointment appointment,
            Long veterinarianId) {

        if (!Objects.equals(
                appointment.getVetId(),
                veterinarianId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Appointment is not assigned to you"
            );
        }

        if (appointment.getAnimalId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Appointment has no associated patient"
            );
        }

        Instant now = Instant.now();

        String status =
                String.valueOf(appointment.getStatus());

        if ("CONFIRMED".equals(status)) {

            if (appointment.getAppointmentDate() == null ||
                    appointment.getAppointmentTime() == null) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Appointment schedule is incomplete"
                );
            }

            Instant scheduledAt =
                    appointment.getAppointmentDate()
                            .atTime(
                                    appointment.getAppointmentTime()
                            )
                            .atZone(CLINIC_ZONE)
                            .toInstant();

            if (now.isBefore(scheduledAt)) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Appointment has not started yet"
                );
            }

            if (!now.isBefore(
                    scheduledAt.plus(7, ChronoUnit.DAYS))) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Confirmed appointment clinical window expired"
                );
            }

            return;
        }

        if ("COMPLETED".equals(status)) {

            Instant completedAt =
                    appointment.getCompletedAt();

            if (completedAt == null ||
                    completedAt.isAfter(now)) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Valid appointment completion time required"
                );
            }

            if (!now.isBefore(
                    completedAt.plus(90, ChronoUnit.DAYS))) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Completed appointment clinical window expired"
                );
            }

            return;
        }

        throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Only eligible confirmed or completed appointments "
                        + "allow clinical vaccination records"
        );
    }

    // VALIDATE CLINICAL RECORD ASSOCIATION
    private void requireClinicalAssociation(
            Vaccination vaccination,
            Appointment appointment,
            Long veterinarianId) {

        if (vaccination.getAppointmentId() == null ||
                vaccination.getAdministeredBy() == null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Personal vaccination cannot be modified "
                            + "through the clinical API"
            );
        }

        if (!Objects.equals(
                vaccination.getAdministeredBy(),
                veterinarianId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vaccination belongs to another veterinarian"
            );
        }

        if (!Objects.equals(
                vaccination.getAppointmentId(),
                appointment.getAppointmentId()) ||

                !Objects.equals(
                        vaccination.getAnimalId(),
                        appointment.getAnimalId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vaccination does not belong to this appointment"
            );
        }
    }

    // VALIDATE CLINICAL VACCINATION REQUEST
    private void validateRequest(
            ClinicalVaccinationRequest request,
            Appointment appointment,
            boolean correction) {

        if (request == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccination details are required"
            );
        }

        String vaccineName =
                normalizeOptional(request.vaccineName());

        if (vaccineName == null ||
                vaccineName.length() > 150) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccine name must contain 1 to 150 characters"
            );
        }

        if (request.doseNumber() == null ||
                request.doseNumber() <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Positive dose number is required"
            );
        }

        if (request.administeredDate() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Administered date is required"
            );
        }

        LocalDate today =
                LocalDate.now(CLINIC_ZONE);

        if (request.administeredDate().isAfter(today)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Administered date cannot be in the future"
            );
        }

        if (appointment.getAppointmentDate() == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Appointment date is missing"
            );
        }

        if (request.administeredDate().isBefore(
                appointment.getAppointmentDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Administered date cannot be before appointment date"
            );
        }

        if (request.nextDueDate() != null &&
                request.nextDueDate().isBefore(
                        request.administeredDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Next due date cannot be before administered date"
            );
        }

        if (request.notes() != null &&
                request.notes().length() > 10000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Notes cannot exceed 10000 characters"
            );
        }

        String reason =
                normalizeOptional(request.changeReason());

        if (correction && reason == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Correction reason is required"
            );
        }

        if (reason != null && reason.length() > 2000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Correction reason cannot exceed 2000 characters"
            );
        }
    }

    // APPLY VALIDATED CLINICAL DATA
    private void applyRequest(
            Vaccination vaccination,
            ClinicalVaccinationRequest request) {

        vaccination.setVaccineName(
                request.vaccineName().strip()
        );

        vaccination.setDoseNumber(
                request.doseNumber()
        );

        vaccination.setAdministeredDate(
                request.administeredDate()
        );

        vaccination.setNextDueDate(
                request.nextDueDate()
        );

        vaccination.setNotes(
                normalizeOptional(request.notes())
        );

        // Clinical records represent administered vaccines
        vaccination.setStatus("COMPLETED");
    }

    // CREATE AUDIT SNAPSHOT
    private Map<String, Object> snapshot(
            Vaccination vaccination) {

        Map<String, Object> data =
                new LinkedHashMap<>();

        data.put(
                "vaccinationId",
                vaccination.getVaccinationId()
        );

        data.put(
                "animalId",
                vaccination.getAnimalId()
        );

        data.put(
                "appointmentId",
                vaccination.getAppointmentId()
        );

        data.put(
                "administeredBy",
                vaccination.getAdministeredBy()
        );

        data.put(
                "vaccineName",
                vaccination.getVaccineName()
        );

        data.put(
                "doseNumber",
                vaccination.getDoseNumber()
        );

        data.put(
                "administeredDate",
                vaccination.getAdministeredDate() == null
                        ? null
                        : vaccination.getAdministeredDate().toString()
        );

        data.put(
                "nextDueDate",
                vaccination.getNextDueDate() == null
                        ? null
                        : vaccination.getNextDueDate().toString()
        );

        data.put(
                "status",
                vaccination.getStatus()
        );

        data.put(
                "notes",
                vaccination.getNotes()
        );

        return data;
    }

    // NORMALIZE OPTIONAL TEXT
    private String normalizeOptional(String value) {

        if (value == null || value.isBlank()) {
            return null;
        }

        return value.strip();
    }

    // VALIDATE IDENTIFIER
    private void validateId(Long id, String name) {

        if (id == null || id <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid " + name + " ID is required"
            );
        }
    }
}