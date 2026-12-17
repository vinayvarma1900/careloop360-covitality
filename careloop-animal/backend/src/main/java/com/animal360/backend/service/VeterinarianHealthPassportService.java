package com.animal360.backend.service;

import com.animal360.backend.dto.*;
import com.animal360.backend.entity.Animal;
import com.animal360.backend.repository.*;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class VeterinarianHealthPassportService {

    private final VeterinarianPatientService patientService;
    private final AnimalRepository animalRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final VaccinationRepository vaccinationRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final MedicalDocumentRepository medicalDocumentRepository;

    public VeterinarianHealthPassportService(
            VeterinarianPatientService patientService,
            AnimalRepository animalRepository,
            MedicalRecordRepository medicalRecordRepository,
            VaccinationRepository vaccinationRepository,
            PrescriptionRepository prescriptionRepository,
            MedicalDocumentRepository medicalDocumentRepository) {

        this.patientService = patientService;
        this.animalRepository = animalRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.vaccinationRepository = vaccinationRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.medicalDocumentRepository = medicalDocumentRepository;
    }

    @Transactional(readOnly = true)
    public VeterinarianHealthPassportResponse getHealthPassport(
            Long animalId) {

        // Verify veterinarian's patient access
        patientService.requireHealthPassportAccess(animalId);

        // Retrieve patient
        Animal animal = animalRepository
                .findById(animalId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Patient not found."
                ));

        // MEDICAL RECORDS
        List<HealthPassportMedicalRecordResponse> medicalRecords =
                medicalRecordRepository
                        .findByAnimalId(animalId)
                        .stream()
                        .map(record ->
                                new HealthPassportMedicalRecordResponse(
                                        record.getRecordId(),
                                        record.getVetId(),
                                        record.getAppointmentId(),
                                        record.getRecordType(),
                                        record.getDiagnosis(),
                                        record.getSymptoms(),
                                        record.getTreatment(),
                                        record.getNotes(),
                                        record.getRecordDate()
                                )
                        )
                        .toList();

        // Valid medical record identifiers
       Set<Long> validRecordIds = medicalRecords
        .stream()
        .filter(Objects::nonNull)
        .map(record -> record.recordId())
        .filter(Objects::nonNull)
        .collect(Collectors.toSet());

        // VACCINATIONS
        List<HealthPassportVaccinationResponse> vaccinations =
                vaccinationRepository
                        .findByAnimalId(animalId)
                        .stream()
                        .map(vaccination ->
                                new HealthPassportVaccinationResponse(
                                        vaccination.getVaccinationId(),
                                        vaccination.getVaccineName(),
                                        vaccination.getDoseNumber(),
                                        vaccination.getAdministeredDate(),
                                        vaccination.getNextDueDate(),
                                        vaccination.getAdministeredBy(),
                                        vaccination.getAppointmentId(),
                                        vaccination.getStatus(),
                                        vaccination.getNotes()
                                )
                        )
                        .toList();

        // PRESCRIPTIONS
        List<HealthPassportPrescriptionResponse> prescriptions =
                prescriptionRepository
                        .findByAnimalIdOrderByStartDateDescPrescriptionIdDesc(
                                animalId
                        )
                        .stream()
                        .filter(prescription ->
                                validRecordIds.contains(
                                        prescription.getMedicalRecordId()
                                )
                        )
                        .map(prescription ->
                                new HealthPassportPrescriptionResponse(
                                        prescription.getPrescriptionId(),
                                        prescription.getVetId(),
                                        prescription.getMedicalRecordId(),
                                        prescription.getMedicineName(),
                                        prescription.getDosage(),
                                        prescription.getFrequency(),
                                        prescription.getStartDate(),
                                        prescription.getEndDate(),
                                        prescription.getInstructions()
                                )
                        )
                        .toList();

        // MEDICAL DOCUMENTS
        List<HealthPassportMedicalDocumentResponse> medicalDocuments =
                medicalDocumentRepository
                        .findByAnimalId(animalId)
                        .stream()
                        .filter(document ->
                                document.getRecordId() == null ||
                                validRecordIds.contains(
                                        document.getRecordId()
                                )
                        )
                        .map(document ->
                                new HealthPassportMedicalDocumentResponse(
                                        document.getDocumentId(),
                                        document.getRecordId(),
                                        document.getDocumentName(),
                                        document.getDocumentType(),
                                        document.getVerificationStatus(),
                                        document.getUploadedAt()
                                )
                        )
                        .toList();

        // RETURN COMPLETE DIGITAL HEALTH PASSPORT
        return new VeterinarianHealthPassportResponse(
                animal.getAnimalId(),
                animal.getAnimalName(),
                animal.getSpeciesId(),
                animal.getBreed(),
                animal.getDateOfBirth(),
                animal.getGender(),
                medicalRecords,
                vaccinations,
                prescriptions,
                medicalDocuments
        );
    }
}