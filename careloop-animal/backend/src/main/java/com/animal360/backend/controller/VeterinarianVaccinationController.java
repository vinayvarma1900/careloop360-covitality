package com.animal360.backend.controller;

import com.animal360.backend.dto.ClinicalVaccinationRequest;
import com.animal360.backend.entity.Vaccination;
import com.animal360.backend.entity.VaccinationAudit;
import com.animal360.backend.service.VeterinarianVaccinationService;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/veterinarians/me/vaccinations")
@PreAuthorize("hasRole('VETERINARIAN')")
public class VeterinarianVaccinationController {

    private final VeterinarianVaccinationService vaccinationService;

    public VeterinarianVaccinationController(
            VeterinarianVaccinationService vaccinationService) {

        this.vaccinationService = vaccinationService;
    }

    // CREATE CLINICAL VACCINATION
    @PostMapping("/appointment/{appointmentId}")
    public ResponseEntity<Vaccination> createVaccination(
            @PathVariable Long appointmentId,
            @RequestBody ClinicalVaccinationRequest request) {

        Vaccination created =
                vaccinationService.createVaccination(
                        appointmentId,
                        request
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(created);
    }

    // CORRECT CLINICAL VACCINATION
    @PutMapping("/appointment/{appointmentId}/{vaccinationId}")
    public ResponseEntity<Vaccination> updateVaccination(
            @PathVariable Long appointmentId,
            @PathVariable Long vaccinationId,
            @RequestBody ClinicalVaccinationRequest request) {

        Vaccination updated =
                vaccinationService.updateVaccination(
                        appointmentId,
                        vaccinationId,
                        request
                );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(updated);
    }

    // GET PATIENT VACCINATION HISTORY
    @GetMapping("/animal/{animalId}")
    public ResponseEntity<List<Vaccination>> getVaccinationsByAnimalId(
            @PathVariable Long animalId) {

        List<Vaccination> vaccinations =
                vaccinationService.getVaccinationsByAnimalId(
                        animalId
                );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(vaccinations);
    }

    // GET CLINICAL VACCINATION AUDIT HISTORY
    @GetMapping("/{vaccinationId}/audit")
    public ResponseEntity<List<VaccinationAudit>> getVaccinationAudit(
            @PathVariable Long vaccinationId) {

        List<VaccinationAudit> auditHistory =
                vaccinationService.getVaccinationAudit(
                        vaccinationId
                );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(auditHistory);
    }
}