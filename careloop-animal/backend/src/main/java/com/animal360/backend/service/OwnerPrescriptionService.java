
package com.animal360.backend.service;

import com.animal360.backend.dto.OwnerPrescriptionResponse;

import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.entity.Prescription;
import com.animal360.backend.entity.User;

import com.animal360.backend.repository.AnimalRepository;
import com.animal360.backend.repository.MedicalRecordRepository;
import com.animal360.backend.repository.PrescriptionRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class OwnerPrescriptionService {

    private final PrescriptionRepository prescriptionRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final AnimalRepository animalRepository;
    private final CurrentUserService currentUserService;

    public OwnerPrescriptionService(
            PrescriptionRepository prescriptionRepository,
            MedicalRecordRepository medicalRecordRepository,
            AnimalRepository animalRepository,
            CurrentUserService currentUserService) {

        this.prescriptionRepository = prescriptionRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.animalRepository = animalRepository;
        this.currentUserService = currentUserService;
    }

    // ==========================================
    // GET PRESCRIPTIONS BY ANIMAL
    // ==========================================

    @Transactional(readOnly = true)
    public List<OwnerPrescriptionResponse> getAnimalPrescriptions(
            Long animalId) {

        User owner = requireOwner();

        requireAnimalOwnership(animalId, owner);

        Map<Long, MedicalRecord> records = new HashMap<>();

        for (MedicalRecord record :
                medicalRecordRepository.findByAnimalId(animalId)) {

            if (record != null && record.getRecordId() != null) {

                records.put(record.getRecordId(), record);
            }
        }

        return prescriptionRepository
                .findByAnimalIdOrderByStartDateDescPrescriptionIdDesc(
                        animalId)
                .stream()
                .filter(prescription ->
                        hasValidAssociation(
                                prescription,
                                records.get(
                                        prescription.getMedicalRecordId())))
                .map(prescription ->
                        toResponse(
                                prescription,
                                records.get(
                                        prescription.getMedicalRecordId())))
                .toList();
    }

    // ==========================================
    // GET PRESCRIPTIONS BY MEDICAL RECORD
    // ==========================================

    @Transactional(readOnly = true)
    public List<OwnerPrescriptionResponse> getRecordPrescriptions(
            Long recordId) {

        User owner = requireOwner();

        if (recordId == null || recordId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid medical record ID is required");
        }

        MedicalRecord record = medicalRecordRepository
                .findById(recordId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Medical record not found"));

        requireAnimalOwnership(
                record.getAnimalId(),
                owner);

        return prescriptionRepository
                .findByMedicalRecordIdOrderByStartDateDescPrescriptionIdDesc(
                        recordId)
                .stream()
                .filter(prescription ->
                        hasValidAssociation(
                                prescription,
                                record))
                .map(prescription ->
                        toResponse(
                                prescription,
                                record))
                .toList();
    }

    // ==========================================
    // VERIFY OWNER ROLE
    // ==========================================

    private User requireOwner() {

        User user = currentUserService.getCurrentUser();

        if (!"OWNER".equals(
                String.valueOf(user.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Owner access required");
        }

        return user;
    }

    // ==========================================
    // VERIFY ANIMAL OWNERSHIP
    // ==========================================

    private void requireAnimalOwnership(
            Long animalId,
            User owner) {

        if (animalId == null || animalId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid animal ID is required");
        }

        Animal animal = animalRepository
                .findById(animalId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Animal not found"));

        if (owner.getUserId() == null ||
                !Objects.equals(
                        owner.getUserId(),
                        animal.getOwnerId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access another owner's prescriptions");
        }
    }

    // ==========================================
    // VERIFY CLINICAL ASSOCIATIONS
    // ==========================================

    private boolean hasValidAssociation(
            Prescription prescription,
            MedicalRecord record) {

        return prescription != null
                && record != null
                && record.getRecordId() != null
                && record.getAnimalId() != null
                && record.getVetId() != null
                && record.getAppointmentId() != null

                && Objects.equals(
                        prescription.getMedicalRecordId(),
                        record.getRecordId())

                && Objects.equals(
                        prescription.getAnimalId(),
                        record.getAnimalId())

                && Objects.equals(
                        prescription.getVetId(),
                        record.getVetId());
    }

    // ==========================================
    // CONVERT ENTITY TO READ-ONLY RESPONSE
    // ==========================================

    private OwnerPrescriptionResponse toResponse(
            Prescription prescription,
            MedicalRecord record) {

        return new OwnerPrescriptionResponse(

                prescription.getPrescriptionId(),
                prescription.getAnimalId(),
                prescription.getVetId(),
                prescription.getMedicalRecordId(),

                prescription.getMedicineName(),
                prescription.getDosage(),
                prescription.getFrequency(),

                prescription.getStartDate(),
                prescription.getEndDate(),

                prescription.getInstructions(),

                record.getRecordType(),
                record.getRecordDate()
        );
    }
}
