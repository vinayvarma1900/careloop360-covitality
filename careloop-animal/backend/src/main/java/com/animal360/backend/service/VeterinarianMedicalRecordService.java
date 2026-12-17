package com.animal360.backend.service;

import com.animal360.backend.dto.ClinicalMedicalRecordRequest;
import com.animal360.backend.entity.Appointment;
import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.entity.MedicalRecordAudit;
import com.animal360.backend.entity.User;
import com.animal360.backend.entity.Veterinarian;
import com.animal360.backend.repository.MedicalRecordRepository;
import com.animal360.backend.repository.MedicalRecordAuditRepository;
import com.animal360.backend.repository.VeterinarianRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.Objects;
import java.util.Set;

@Service
public class VeterinarianMedicalRecordService {

    private final MedicalRecordRepository medicalRecordRepository;
    private final MedicalRecordAuditRepository auditRepository;
    private final VeterinarianRepository veterinarianRepository;
    private final CurrentUserService currentUserService;
    private final AppointmentService appointmentService;
    private final VeterinarianPatientService patientService;

    private static final ZoneId APPOINTMENT_ZONE =
            ZoneId.of("Asia/Kolkata");

    private static final long CONFIRMED_ACCESS_DAYS = 7;
    private static final long COMPLETED_ACCESS_DAYS = 90;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "CONSULTATION",
            "DIAGNOSIS",
            "TREATMENT",
            "SURGERY",
            "FOLLOW_UP"
    );

    public VeterinarianMedicalRecordService(
            MedicalRecordRepository medicalRecordRepository,
            MedicalRecordAuditRepository auditRepository,
            VeterinarianRepository veterinarianRepository,
            CurrentUserService currentUserService,
            AppointmentService appointmentService,
            VeterinarianPatientService patientService) {

        this.medicalRecordRepository = medicalRecordRepository;
        this.auditRepository = auditRepository;
        this.veterinarianRepository = veterinarianRepository;
        this.currentUserService = currentUserService;
        this.appointmentService = appointmentService;
        this.patientService = patientService;
    }

    // CREATE CLINICAL MEDICAL RECORD
    @Transactional
    public MedicalRecord createRecord(
            Long appointmentId,
            ClinicalMedicalRecordRequest request) {

        User currentUser = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        validateRequest(request, false);

        Appointment appointment =
                appointmentService.getAppointmentByIdForUpdate(
                        appointmentId);

        requireClinicalAppointment(
                appointment,
                veterinarian.getVetId());

        validateRecordDate(request, appointment);

        MedicalRecord record = new MedicalRecord();

        record.setAnimalId(appointment.getAnimalId());
        record.setVetId(veterinarian.getVetId());
        record.setAppointmentId(appointment.getAppointmentId());

        applyRequest(record, request);

        MedicalRecord savedRecord =
                medicalRecordRepository.saveAndFlush(record);

        auditRepository.save(
                new MedicalRecordAudit(
                        savedRecord.getRecordId(),
                        currentUser.getUserId(),
                        "CREATE",
                        null,
                        snapshot(savedRecord),
                        null
                )
        );

        return savedRecord;
    }

    // UPDATE EXISTING CLINICAL RECORD
    @Transactional
    public MedicalRecord updateRecord(
            Long appointmentId,
            Long recordId,
            ClinicalMedicalRecordRequest request) {

        User currentUser = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        validateRequest(request, true);

        // Always lock appointment before medical record
        Appointment appointment =
                appointmentService.getAppointmentByIdForUpdate(
                        appointmentId);

        requireClinicalAppointment(
                appointment,
                veterinarian.getVetId());

        MedicalRecord record = medicalRecordRepository
                .findByIdForUpdate(recordId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Medical record not found"
                ));

        requireRecordAssociation(
                record,
                appointment,
                veterinarian.getVetId());

        validateRecordDate(request, appointment);

        Map<String, Object> previousData = snapshot(record);

        applyRequest(record, request);

        MedicalRecord savedRecord =
                medicalRecordRepository.saveAndFlush(record);

        auditRepository.save(
                new MedicalRecordAudit(
                        savedRecord.getRecordId(),
                        currentUser.getUserId(),
                        "UPDATE",
                        previousData,
                        snapshot(savedRecord),
                        request.changeReason().trim()
                )
        );

        return savedRecord;
    }

    // READ PATIENT MEDICAL RECORDS
    @Transactional(readOnly = true)
    public List<MedicalRecord> getPatientRecords(Long animalId) {

        User currentUser = currentUserService.getCurrentUser();

        requireVerifiedVeterinarian(currentUser);

        patientService.requireHealthPassportAccess(animalId);

        return medicalRecordRepository.findByAnimalId(animalId);
    }

    // READ AUTHOR'S CLINICAL AUDIT HISTORY
    @Transactional(readOnly = true)
    public List<MedicalRecordAudit> getAuditHistory(Long recordId) {

        User currentUser = currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        MedicalRecord record = medicalRecordRepository
                .findById(recordId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Medical record not found"
                ));

        if (!Objects.equals(
                record.getVetId(),
                veterinarian.getVetId())
                || record.getAppointmentId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Clinical audit access denied"
            );
        }

        Appointment appointment =
                appointmentService.getAppointmentById(
                        record.getAppointmentId());

        requireRecordAssociation(
                record,
                appointment,
                veterinarian.getVetId());

        requireClinicalAppointment(
                appointment,
                veterinarian.getVetId());

        return auditRepository
                .findByRecordIdOrderByAuditIdAsc(recordId);
    }

    // VERIFY AUTHENTICATED VETERINARIAN
    private Veterinarian requireVerifiedVeterinarian(User user) {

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
                        "Veterinarian profile unavailable"
                ));

        if (!"VERIFIED".equals(
                veterinarian.getVerificationStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Verified veterinarian required"
            );
        }

        return veterinarian;
    }

    // VERIFY APPOINTMENT ELIGIBILITY
    private void requireClinicalAppointment(
            Appointment appointment,
            Long vetId) {

        if (!Objects.equals(appointment.getVetId(), vetId)
                || appointment.getAnimalId() == null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Appointment access denied"
            );
        }

        Instant now = Instant.now();

        if ("CONFIRMED".equals(appointment.getStatus())
                && appointment.getAppointmentDate() != null
                && appointment.getAppointmentTime() != null) {

            Instant scheduledAt = LocalDateTime.of(
                    appointment.getAppointmentDate(),
                    appointment.getAppointmentTime()
            ).atZone(APPOINTMENT_ZONE).toInstant();

            Instant expiresAt = scheduledAt.plus(
                    CONFIRMED_ACCESS_DAYS,
                    ChronoUnit.DAYS);

            if (!now.isBefore(scheduledAt)
                    && now.isBefore(expiresAt)) {

                return;
            }
        }

        if ("COMPLETED".equals(appointment.getStatus())
                && appointment.getCompletedAt() != null) {

            Instant completedAt = appointment.getCompletedAt();

            Instant expiresAt = completedAt.plus(
                    COMPLETED_ACCESS_DAYS,
                    ChronoUnit.DAYS);

            if (!completedAt.isAfter(now)
                    && now.isBefore(expiresAt)) {

                return;
            }
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Appointment is not eligible for clinical operations"
        );
    }

    // PREVENT CROSS-PATIENT AND CROSS-VET MODIFICATIONS
    private void requireRecordAssociation(
            MedicalRecord record,
            Appointment appointment,
            Long vetId) {

        boolean valid =
                Objects.equals(record.getVetId(), vetId)
                && Objects.equals(appointment.getVetId(), vetId)
                && Objects.equals(
                        record.getAnimalId(),
                        appointment.getAnimalId())
                && Objects.equals(
                        record.getAppointmentId(),
                        appointment.getAppointmentId());

        if (!valid) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Clinical record access denied"
            );
        }
    }

    // VALIDATE CLINICAL REQUEST
    private void validateRequest(
            ClinicalMedicalRecordRequest request,
            boolean update) {

        if (request == null
                || request.recordType() == null
                || !ALLOWED_TYPES.contains(request.recordType())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid medical record type"
            );
        }

        if (request.recordDate() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Record date is required"
            );
        }

        if (isBlank(request.diagnosis())
                && isBlank(request.symptoms())
                && isBlank(request.treatment())
                && isBlank(request.notes())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Clinical information is required"
            );
        }

        if (update && isBlank(request.changeReason())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Change reason is required"
            );
        }

        validateLength(request.diagnosis(), 10000);
        validateLength(request.symptoms(), 10000);
        validateLength(request.treatment(), 10000);
        validateLength(request.notes(), 10000);
        validateLength(request.changeReason(), 2000);
    }

    private void validateRecordDate(
            ClinicalMedicalRecordRequest request,
            Appointment appointment) {

        LocalDate today = LocalDate.now(APPOINTMENT_ZONE);

        if (request.recordDate().isAfter(today)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Record date cannot be in the future"
            );
        }

        if (appointment.getAppointmentDate() == null
                || request.recordDate().isBefore(
                        appointment.getAppointmentDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Record date cannot precede appointment date"
            );
        }
    }

    private boolean isBlank(String value) {

        return value == null || value.isBlank();
    }

    private void validateLength(String value, int maxLength) {

        if (value != null && value.length() > maxLength) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Clinical text exceeds maximum length"
            );
        }
    }

    // APPLY ONLY EDITABLE CLINICAL FIELDS
    private void applyRequest(
            MedicalRecord record,
            ClinicalMedicalRecordRequest request) {

        record.setRecordType(request.recordType());
        record.setDiagnosis(request.diagnosis());
        record.setSymptoms(request.symptoms());
        record.setTreatment(request.treatment());
        record.setNotes(request.notes());
        record.setRecordDate(request.recordDate());
    }

    // CREATE INDEPENDENT AUDIT SNAPSHOT
    private Map<String, Object> snapshot(MedicalRecord record) {

        Map<String, Object> data = new LinkedHashMap<>();

        data.put("recordId", record.getRecordId());
        data.put("animalId", record.getAnimalId());
        data.put("vetId", record.getVetId());
        data.put("appointmentId", record.getAppointmentId());
        data.put("recordType", record.getRecordType());
        data.put("diagnosis", record.getDiagnosis());
        data.put("symptoms", record.getSymptoms());
        data.put("treatment", record.getTreatment());
        data.put("notes", record.getNotes());

        data.put(
                "recordDate",
                record.getRecordDate() == null
                        ? null
                        : record.getRecordDate().toString()
        );

        return data;
    }
}