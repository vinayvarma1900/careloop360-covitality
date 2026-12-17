package com.animal360.backend.service;

import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.entity.User;
import com.animal360.backend.repository.AnimalRepository;
import com.animal360.backend.repository.MedicalRecordRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
public class MedicalRecordService {

    private final MedicalRecordRepository medicalRecordRepository;
    private final AnimalRepository animalRepository;
    private final CurrentUserService currentUserService;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "CONSULTATION",
            "DIAGNOSIS",
            "TREATMENT",
            "SURGERY",
            "FOLLOW_UP"
    );

    public MedicalRecordService(
            MedicalRecordRepository medicalRecordRepository,
            AnimalRepository animalRepository,
            CurrentUserService currentUserService) {

        this.medicalRecordRepository = medicalRecordRepository;
        this.animalRepository = animalRepository;
        this.currentUserService = currentUserService;
    }

    // GET RECORDS BY ANIMAL
    @Transactional(readOnly = true)
    public List<MedicalRecord> getRecordsByAnimal(Long animalId) {

        requireAnimalAccess(animalId);

        return medicalRecordRepository.findByAnimalId(animalId);
    }

    // GET SINGLE RECORD
    @Transactional(readOnly = true)
    public MedicalRecord getRecordById(Long recordId) {

        MedicalRecord record = medicalRecordRepository
                .findById(recordId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Medical record not found"));

        requireAnimalAccess(record.getAnimalId());

        return record;
    }

    // CREATE PERSONAL RECORD
    @Transactional
    public MedicalRecord saveRecord(MedicalRecord record) {

        requireAnimalAccess(record.getAnimalId());

        requirePersonalRecord(record);

        validateRecord(record);

        if (record.getRecordId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Use the update operation for existing records");
        }

        record.setVetId(null);
        record.setAppointmentId(null);

        return medicalRecordRepository.save(record);
    }

    // UPDATE PERSONAL RECORD WITH TRANSACTIONAL LOCK
    @Transactional
    public MedicalRecord updatePersonalRecord(
            Long recordId,
            MedicalRecord updatedRecord) {

        MedicalRecord existingRecord =
                findRecordForUpdate(recordId);

        requireAnimalAccess(existingRecord.getAnimalId());

        requirePersonalRecord(existingRecord);

        requirePersonalRecord(updatedRecord);

        validateRecord(updatedRecord);

        if (updatedRecord.getAnimalId() != null &&
                !Objects.equals(
                        existingRecord.getAnimalId(),
                        updatedRecord.getAnimalId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Medical record animal cannot be changed");
        }

        existingRecord.setRecordType(
                updatedRecord.getRecordType());

        existingRecord.setDiagnosis(
                updatedRecord.getDiagnosis());

        existingRecord.setSymptoms(
                updatedRecord.getSymptoms());

        existingRecord.setTreatment(
                updatedRecord.getTreatment());

        existingRecord.setNotes(
                updatedRecord.getNotes());

        existingRecord.setRecordDate(
                updatedRecord.getRecordDate());

        return medicalRecordRepository.save(existingRecord);
    }

    // PROTECT CLINICAL RECORDS
    public void requirePersonalRecord(MedicalRecord record) {

        if (record.getVetId() != null ||
                record.getAppointmentId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Professional clinical records are protected");
        }
    }

    // DELETE PERSONAL RECORD - ADMIN ONLY
    @Transactional
    public void deleteRecord(Long recordId) {

        User currentUser = currentUserService.getCurrentUser();

        if (!"ADMIN".equals(
                String.valueOf(currentUser.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required");
        }

        MedicalRecord record = findRecordForUpdate(recordId);

        requirePersonalRecord(record);

        medicalRecordRepository.delete(record);
    }

    // ACQUIRE DATABASE WRITE LOCK
    private MedicalRecord findRecordForUpdate(Long recordId) {

        return medicalRecordRepository
                .findByIdForUpdate(recordId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Medical record not found"));
    }

    // VERIFY ROLE AND ANIMAL OWNERSHIP
    private void requireAnimalAccess(Long animalId) {

        if (animalId == null || animalId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid animal ID is required");
        }

        User currentUser = currentUserService.getCurrentUser();

        String role = String.valueOf(currentUser.getRole());

        if (!"OWNER".equals(role) && !"ADMIN".equals(role)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Medical record access denied");
        }

        Animal animal = animalRepository.findById(animalId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Animal not found"));

        if ("OWNER".equals(role) &&
                !Objects.equals(
                        currentUser.getUserId(),
                        animal.getOwnerId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access another owner's medical records");
        }
    }

    // VALIDATE RECORD DATA
    private void validateRecord(MedicalRecord record) {

        if (record.getRecordType() == null ||
                !ALLOWED_TYPES.contains(record.getRecordType())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid medical record type");
        }

        if (record.getRecordDate() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Record date is required");
        }
    }
}