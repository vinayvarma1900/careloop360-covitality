
package com.animal360.backend.service;

import com.animal360.backend.dto.PrescriptionRequest;

import com.animal360.backend.entity.Appointment;
import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.entity.Prescription;
import com.animal360.backend.entity.PrescriptionAudit;
import com.animal360.backend.entity.User;
import com.animal360.backend.entity.Veterinarian;

import com.animal360.backend.repository.MedicalRecordRepository;
import com.animal360.backend.repository.PrescriptionRepository;
import com.animal360.backend.repository.PrescriptionAuditRepository;
import com.animal360.backend.repository.VeterinarianRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class VeterinarianPrescriptionService {

    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionAuditRepository auditRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final VeterinarianRepository veterinarianRepository;
    private final CurrentUserService currentUserService;
    private final AppointmentService appointmentService;
    private final VeterinarianPatientService patientService;

    private static final ZoneId APPOINTMENT_ZONE =
            ZoneId.of("Asia/Kolkata");

    private static final long CONFIRMED_ACCESS_DAYS = 7;

    private static final long COMPLETED_ACCESS_DAYS = 90;

    public VeterinarianPrescriptionService(
            PrescriptionRepository prescriptionRepository,
            PrescriptionAuditRepository auditRepository,
            MedicalRecordRepository medicalRecordRepository,
            VeterinarianRepository veterinarianRepository,
            CurrentUserService currentUserService,
            AppointmentService appointmentService,
            VeterinarianPatientService patientService) {

        this.prescriptionRepository = prescriptionRepository;
        this.auditRepository = auditRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.veterinarianRepository = veterinarianRepository;
        this.currentUserService = currentUserService;
        this.appointmentService = appointmentService;
        this.patientService = patientService;
    }

    // ==========================================
    // CREATE PRESCRIPTION
    // ==========================================

    @Transactional
    public Prescription createPrescription(
            Long recordId,
            PrescriptionRequest request) {

        User currentUser =
                currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        validateRequest(request, false);

        MedicalRecord record =
                lockAuthorizedClinicalRecord(
                        recordId,
                        veterinarian.getVetId());

        validateTreatmentDates(request, record);

        Prescription prescription = new Prescription();

        prescription.setAnimalId(record.getAnimalId());
        prescription.setVetId(veterinarian.getVetId());
        prescription.setMedicalRecordId(record.getRecordId());

        applyRequest(prescription, request);

        Prescription saved =
                prescriptionRepository.saveAndFlush(prescription);

        auditRepository.save(
                new PrescriptionAudit(
                        saved.getPrescriptionId(),
                        currentUser.getUserId(),
                        "CREATE",
                        null,
                        snapshot(saved),
                        null
                )
        );

        return saved;
    }

    // ==========================================
    // UPDATE PRESCRIPTION
    // ==========================================

    @Transactional
    public Prescription updatePrescription(
            Long recordId,
            Long prescriptionId,
            PrescriptionRequest request) {

        User currentUser =
                currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        validateRequest(request, true);

        MedicalRecord record =
                lockAuthorizedClinicalRecord(
                        recordId,
                        veterinarian.getVetId());

        Prescription prescription = prescriptionRepository
                .findByIdForUpdate(prescriptionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Prescription not found"
                ));

        requirePrescriptionAssociation(
                prescription,
                record,
                veterinarian.getVetId());

        validateTreatmentDates(request, record);

        Map<String, Object> previousData =
                snapshot(prescription);

        applyRequest(prescription, request);

        Map<String, Object> newData =
                snapshot(prescription);

        // Avoid redundant audit entries
        // when no prescription information changes.
        if (previousData.equals(newData)) {
            return prescription;
        }

        Prescription saved =
                prescriptionRepository.saveAndFlush(prescription);

        auditRepository.save(
                new PrescriptionAudit(
                        saved.getPrescriptionId(),
                        currentUser.getUserId(),
                        "UPDATE",
                        previousData,
                        snapshot(saved),
                        request.changeReason().trim()
                )
        );

        return saved;
    }

    // ==========================================
    // READ PRESCRIPTIONS BY MEDICAL RECORD
    // ==========================================

    @Transactional(readOnly = true)
    public List<Prescription> getRecordPrescriptions(
            Long recordId) {

        User currentUser =
                currentUserService.getCurrentUser();

        requireVerifiedVeterinarian(currentUser);

        MedicalRecord record = findMedicalRecord(recordId);

        patientService.requireHealthPassportAccess(
                record.getAnimalId());

        return prescriptionRepository
                .findByMedicalRecordIdOrderByStartDateDescPrescriptionIdDesc(
                        recordId)
                .stream()
                .filter(prescription ->
                        Objects.equals(
                                prescription.getAnimalId(),
                                record.getAnimalId())
                        && Objects.equals(
                                prescription.getVetId(),
                                record.getVetId()))
                .toList();
    }

    // ==========================================
    // READ PATIENT PRESCRIPTIONS
    // ==========================================

    @Transactional(readOnly = true)
    public List<Prescription> getPatientPrescriptions(
            Long animalId) {

        User currentUser =
                currentUserService.getCurrentUser();

        requireVerifiedVeterinarian(currentUser);

        patientService.requireHealthPassportAccess(animalId);

        Set<Long> validRecordIds = medicalRecordRepository
                .findByAnimalId(animalId)
                .stream()
                .filter(Objects::nonNull)
                .map(record -> record.getRecordId())
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        return prescriptionRepository
                .findByAnimalIdOrderByStartDateDescPrescriptionIdDesc(
                        animalId)
                .stream()
                .filter(prescription ->
                        validRecordIds.contains(
                                prescription.getMedicalRecordId()))
                .toList();
    }

    // ==========================================
    // READ PRESCRIPTION AUDIT HISTORY
    // ==========================================

    @Transactional(readOnly = true)
    public List<PrescriptionAudit> getAuditHistory(
            Long prescriptionId) {

        User currentUser =
                currentUserService.getCurrentUser();

        Veterinarian veterinarian =
                requireVerifiedVeterinarian(currentUser);

        Prescription prescription = prescriptionRepository
                .findById(prescriptionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Prescription not found"
                ));

        if (!Objects.equals(
                prescription.getVetId(),
                veterinarian.getVetId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Prescription audit access denied"
            );
        }

        MedicalRecord record = findMedicalRecord(
                prescription.getMedicalRecordId());

        requirePrescriptionAssociation(
                prescription,
                record,
                veterinarian.getVetId());

        if (record.getAppointmentId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Clinical appointment required"
            );
        }

        Appointment appointment =
                appointmentService.getAppointmentById(
                        record.getAppointmentId());

        requireClinicalAppointment(
                appointment,
                veterinarian.getVetId());

        requireRecordAssociation(
                record,
                appointment,
                veterinarian.getVetId());

        return auditRepository
                .findByPrescriptionIdOrderByAuditIdAsc(
                        prescriptionId);
    }

    // ==========================================
    // LOCK CLINICAL RECORD
    // Lock order:
    // Appointment -> Medical Record -> Prescription
    // ==========================================

    private MedicalRecord lockAuthorizedClinicalRecord(
            Long recordId,
            Long vetId) {

        MedicalRecord initialRecord =
                findMedicalRecord(recordId);

        if (initialRecord.getAppointmentId() == null
                || !Objects.equals(
                        initialRecord.getVetId(), vetId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Authorized clinical record required"
            );
        }

        Appointment appointment =
                appointmentService.getAppointmentByIdForUpdate(
                        initialRecord.getAppointmentId());

        requireClinicalAppointment(appointment, vetId);

        MedicalRecord record = medicalRecordRepository
                .findByIdForUpdate(recordId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Medical record not found"
                ));

        requireRecordAssociation(
                record,
                appointment,
                vetId);

        return record;
    }

    private MedicalRecord findMedicalRecord(Long recordId) {

        return medicalRecordRepository
                .findById(recordId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Medical record not found"
                ));
    }

    // ==========================================
    // VERIFY VETERINARIAN
    // ==========================================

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

    // ==========================================
    // VERIFY APPOINTMENT ELIGIBILITY
    // ==========================================

    private void requireClinicalAppointment(
            Appointment appointment,
            Long vetId) {

        if (!Objects.equals(
                appointment.getVetId(), vetId)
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

            Instant completedAt =
                    appointment.getCompletedAt();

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
                "Appointment is not eligible for prescriptions"
        );
    }

    // ==========================================
    // VERIFY CLINICAL RECORD ASSOCIATIONS
    // ==========================================

    private void requireRecordAssociation(
            MedicalRecord record,
            Appointment appointment,
            Long vetId) {

        boolean valid =
                Objects.equals(record.getVetId(), vetId)
                && Objects.equals(
                        appointment.getVetId(), vetId)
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

    // ==========================================
    // VERIFY PRESCRIPTION ASSOCIATIONS
    // ==========================================

    private void requirePrescriptionAssociation(
            Prescription prescription,
            MedicalRecord record,
            Long vetId) {

        boolean valid =
                Objects.equals(
                        prescription.getVetId(), vetId)
                && Objects.equals(
                        record.getVetId(), vetId)
                && Objects.equals(
                        prescription.getAnimalId(),
                        record.getAnimalId())
                && Objects.equals(
                        prescription.getMedicalRecordId(),
                        record.getRecordId());

        if (!valid) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Prescription access denied"
            );
        }
    }

    // ==========================================
    // VALIDATE PRESCRIPTION REQUEST
    // ==========================================

    private void validateRequest(
            PrescriptionRequest request,
            boolean update) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Prescription request is required"
            );
        }

        if (isBlank(request.medicineName())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Medicine name is required"
            );
        }

        if (isBlank(request.dosage())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Dosage is required"
            );
        }

        if (isBlank(request.frequency())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Frequency is required"
            );
        }

        if (request.startDate() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Treatment start date is required"
            );
        }

        if (request.endDate() != null
                && request.endDate().isBefore(
                        request.startDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "End date cannot precede start date"
            );
        }

        if (update && isBlank(request.changeReason())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Change reason is required"
            );
        }

        validateLength(request.medicineName(), 200);
        validateLength(request.dosage(), 200);
        validateLength(request.frequency(), 200);
        validateLength(request.instructions(), 10000);
        validateLength(request.changeReason(), 2000);
    }

    private void validateTreatmentDates(
            PrescriptionRequest request,
            MedicalRecord record) {

        if (record.getRecordDate() == null
                || request.startDate().isBefore(
                        record.getRecordDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Treatment cannot start before medical record date"
            );
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private void validateLength(
            String value,
            int maxLength) {

        if (value != null && value.length() > maxLength) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Prescription text exceeds maximum length"
            );
        }
    }

    // ==========================================
    // APPLY EDITABLE FIELDS ONLY
    // ==========================================

    private void applyRequest(
            Prescription prescription,
            PrescriptionRequest request) {

        prescription.setMedicineName(
                request.medicineName().trim());

        prescription.setDosage(
                request.dosage().trim());

        prescription.setFrequency(
                request.frequency().trim());

        prescription.setStartDate(request.startDate());

        prescription.setEndDate(request.endDate());

        prescription.setInstructions(
                isBlank(request.instructions())
                        ? null
                        : request.instructions().trim());
    }

    // ==========================================
    // CREATE INDEPENDENT AUDIT SNAPSHOT
    // ==========================================

    private Map<String, Object> snapshot(
            Prescription prescription) {

        Map<String, Object> data = new LinkedHashMap<>();

        data.put(
                "prescriptionId",
                prescription.getPrescriptionId());

        data.put(
                "animalId",
                prescription.getAnimalId());

        data.put(
                "vetId",
                prescription.getVetId());

        data.put(
                "medicalRecordId",
                prescription.getMedicalRecordId());

        data.put(
                "medicineName",
                prescription.getMedicineName());

        data.put(
                "dosage",
                prescription.getDosage());

        data.put(
                "frequency",
                prescription.getFrequency());

        data.put(
                "startDate",
                prescription.getStartDate() == null
                        ? null
                        : prescription.getStartDate().toString());

        data.put(
                "endDate",
                prescription.getEndDate() == null
                        ? null
                        : prescription.getEndDate().toString());

        data.put(
                "instructions",
                prescription.getInstructions());

        return data;
    }
}
