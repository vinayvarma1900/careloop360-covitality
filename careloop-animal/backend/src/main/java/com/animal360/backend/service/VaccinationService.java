package com.animal360.backend.service;

import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.User;
import com.animal360.backend.entity.Vaccination;
import com.animal360.backend.repository.AnimalRepository;
import com.animal360.backend.repository.VaccinationRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
public class VaccinationService {

    private final VaccinationRepository vaccinationRepository;
    private final AnimalRepository animalRepository;
    private final CurrentUserService currentUserService;

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "PENDING",
            "COMPLETED",
            "OVERDUE"
    );

    public VaccinationService(
            VaccinationRepository vaccinationRepository,
            AnimalRepository animalRepository,
            CurrentUserService currentUserService) {

        this.vaccinationRepository = vaccinationRepository;
        this.animalRepository = animalRepository;
        this.currentUserService = currentUserService;
    }

    // GET ALL VACCINATIONS - ADMIN ONLY
    @Transactional(readOnly = true)
    public List<Vaccination> getAllVaccinations() {

        User user = currentUserService.getCurrentUser();

        if (!"ADMIN".equals(user.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required"
            );
        }

        return vaccinationRepository.findAll();
    }

    // GET PATIENT VACCINATION HISTORY
    @Transactional(readOnly = true)
    public List<Vaccination> getVaccinationsByAnimalId(
            Long animalId) {

        checkAnimalAccess(animalId);

        return vaccinationRepository
                .findByAnimalIdOrderByAdministeredDateDescVaccinationIdDesc(
                        animalId
                );
    }

    // GET SINGLE VACCINATION
    @Transactional(readOnly = true)
    public Vaccination getVaccinationById(
            Long vaccinationId) {

        validateId(vaccinationId);

        Vaccination vaccination = vaccinationRepository
                .findById(vaccinationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vaccination not found"
                ));

        checkAnimalAccess(vaccination.getAnimalId());

        return vaccination;
    }

    // CREATE PERSONAL VACCINATION
    @Transactional
    public Vaccination createVaccination(
            Vaccination request) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccination details are required"
            );
        }

        checkAnimalAccess(request.getAnimalId());

        // Prevent forged clinical associations
        if (request.getAdministeredBy() != null ||
                request.getAppointmentId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Clinical vaccinations must be issued "
                            + "by an authorized veterinarian"
            );
        }

        Vaccination vaccination = new Vaccination();

        vaccination.setAnimalId(request.getAnimalId());
        vaccination.setVaccineName(request.getVaccineName());
        vaccination.setDoseNumber(request.getDoseNumber());

        vaccination.setAdministeredDate(
                request.getAdministeredDate()
        );

        vaccination.setNextDueDate(
                request.getNextDueDate()
        );

        vaccination.setNotes(request.getNotes());

        vaccination.setStatus(
                request.getStatus() == null
                        ? "PENDING"
                        : request.getStatus()
        );

        // Personal records cannot have clinical associations
        vaccination.setAdministeredBy(null);
        vaccination.setAppointmentId(null);

        validateVaccination(vaccination);

        return vaccinationRepository.saveAndFlush(
                vaccination
        );
    }

    // UPDATE PERSONAL VACCINATION
    @Transactional
    public Vaccination updateVaccination(
            Long vaccinationId,
            Vaccination request) {

        validateId(vaccinationId);

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccination details are required"
            );
        }

        Vaccination existing = vaccinationRepository
                .findByIdForUpdate(vaccinationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vaccination not found"
                ));

        checkAnimalAccess(existing.getAnimalId());

        requirePersonalRecord(existing);

        // Prevent reassignment to another animal
        if (request.getAnimalId() != null &&
                !Objects.equals(
                        request.getAnimalId(),
                        existing.getAnimalId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Animal association cannot be changed"
            );
        }

        // Prevent conversion into a clinical vaccination
        if (request.getAdministeredBy() != null ||
                request.getAppointmentId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Clinical associations cannot be assigned"
            );
        }

        // Preserve partial update functionality
        if (request.getVaccineName() != null) {
            existing.setVaccineName(
                    request.getVaccineName()
            );
        }

        if (request.getDoseNumber() != null) {
            existing.setDoseNumber(
                    request.getDoseNumber()
            );
        }

        if (request.getAdministeredDate() != null) {
            existing.setAdministeredDate(
                    request.getAdministeredDate()
            );
        }

        if (request.getNextDueDate() != null) {
            existing.setNextDueDate(
                    request.getNextDueDate()
            );
        }

        if (request.getStatus() != null) {
            existing.setStatus(
                    request.getStatus()
            );
        }

        if (request.getNotes() != null) {
            existing.setNotes(
                    request.getNotes()
            );
        }

        validateVaccination(existing);

        return vaccinationRepository.saveAndFlush(existing);
    }

    // DELETE PERSONAL VACCINATION
    @Transactional
    public void deleteVaccination(Long vaccinationId) {

        validateId(vaccinationId);

        Vaccination vaccination = vaccinationRepository
                .findByIdForUpdate(vaccinationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vaccination not found"
                ));

        checkAnimalAccess(vaccination.getAnimalId());

        requirePersonalRecord(vaccination);

        vaccinationRepository.delete(vaccination);
        vaccinationRepository.flush();
    }

    // PROTECT VETERINARIAN-ISSUED RECORDS
    private void requirePersonalRecord(
            Vaccination vaccination) {

        if (vaccination.getAdministeredBy() != null ||
                vaccination.getAppointmentId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Veterinarian-issued vaccination records "
                            + "cannot be modified or deleted "
                            + "through the personal vaccination API"
            );
        }
    }

    // VALIDATE ANIMAL OWNERSHIP
    private void checkAnimalAccess(Long animalId) {

        if (animalId == null || animalId <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid animal ID is required"
            );
        }

        User user = currentUserService.getCurrentUser();

        String role = String.valueOf(user.getRole());

        if (!"OWNER".equals(role) &&
                !"ADMIN".equals(role)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Owner or administrator access required"
            );
        }

        Animal animal = animalRepository
                .findById(animalId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Animal not found"
                ));

        if ("OWNER".equals(role) &&
                !Objects.equals(
                        user.getUserId(),
                        animal.getOwnerId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access another owner's "
                            + "vaccination records"
            );
        }
    }

    // VALIDATE VACCINATION ID
    private void validateId(Long vaccinationId) {

        if (vaccinationId == null || vaccinationId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Valid vaccination ID is required"
            );
        }
    }

    // VALIDATE PERSONAL VACCINATION DETAILS
    private void validateVaccination(
            Vaccination vaccination) {

        String vaccineName = vaccination.getVaccineName();

        if (vaccineName == null ||
                vaccineName.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccine name is required"
            );
        }

        vaccineName = vaccineName.strip();

        if (vaccineName.length() > 150) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vaccine name cannot exceed 150 characters"
            );
        }

        vaccination.setVaccineName(vaccineName);

        if (vaccination.getDoseNumber() != null &&
                vaccination.getDoseNumber() <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Dose number must be greater than zero"
            );
        }

        if (vaccination.getAdministeredDate() != null &&
                vaccination.getNextDueDate() != null &&
                vaccination.getNextDueDate().isBefore(
                        vaccination.getAdministeredDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Next due date cannot be before "
                            + "administered date"
            );
        }

        if (vaccination.getStatus() == null ||
                !ALLOWED_STATUSES.contains(
                        vaccination.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid vaccination status"
            );
        }

        if (vaccination.getNotes() != null &&
                vaccination.getNotes().length() > 10000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Notes cannot exceed 10000 characters"
            );
        }
    }
}