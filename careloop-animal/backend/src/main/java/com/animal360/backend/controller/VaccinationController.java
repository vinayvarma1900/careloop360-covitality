package com.animal360.backend.controller;

import com.animal360.backend.entity.Vaccination;
import com.animal360.backend.service.VaccinationService;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/vaccinations")
public class VaccinationController {

    private final VaccinationService vaccinationService;

    public VaccinationController(
            VaccinationService vaccinationService) {

        this.vaccinationService = vaccinationService;
    }

    // GET ALL VACCINATIONS - ADMIN ONLY
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<Vaccination>> getAllVaccinations() {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(vaccinationService.getAllVaccinations());
    }

    // GET VACCINATIONS BY ANIMAL
    @GetMapping("/animal/{animalId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<List<Vaccination>> getVaccinationsByAnimalId(
            @PathVariable Long animalId) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                    vaccinationService
                        .getVaccinationsByAnimalId(animalId)
                );
    }

    // GET SINGLE VACCINATION
    @GetMapping("/{vaccinationId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Vaccination> getVaccinationById(
            @PathVariable Long vaccinationId) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                    vaccinationService
                        .getVaccinationById(vaccinationId)
                );
    }

    // CREATE PERSONAL VACCINATION
    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Vaccination> createVaccination(
            @RequestBody Vaccination vaccination) {

        Vaccination created =
                vaccinationService.createVaccination(
                        vaccination
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(created);
    }

    // UPDATE PERSONAL VACCINATION
    @PutMapping("/{vaccinationId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Vaccination> updateVaccination(
            @PathVariable Long vaccinationId,
            @RequestBody Vaccination vaccination) {

        Vaccination updated =
                vaccinationService.updateVaccination(
                        vaccinationId,
                        vaccination
                );

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(updated);
    }

    // DELETE PERSONAL VACCINATION
    @DeleteMapping("/{vaccinationId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<String> deleteVaccination(
            @PathVariable Long vaccinationId) {

        vaccinationService.deleteVaccination(vaccinationId);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                    "Vaccination deleted successfully: "
                    + vaccinationId
                );
    }
}