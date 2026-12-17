
package com.animal360.backend.controller;

import com.animal360.backend.dto.VeterinarianPatientResponse;
import com.animal360.backend.dto.VeterinarianPatientIdentityResponse;
import com.animal360.backend.dto.VeterinarianPatientDetailsResponse;
import com.animal360.backend.dto.VeterinarianHealthPassportResponse;

import com.animal360.backend.service.VeterinarianPatientService;
import com.animal360.backend.service.VeterinarianHealthPassportService;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/veterinarians/me/patients")
@PreAuthorize("hasRole('VETERINARIAN')")
public class VeterinarianPatientController {

    private final VeterinarianPatientService patientService;

    private final VeterinarianHealthPassportService
            healthPassportService;

    public VeterinarianPatientController(
            VeterinarianPatientService patientService,
            VeterinarianHealthPassportService healthPassportService) {

        this.patientService = patientService;
        this.healthPassportService = healthPassportService;
    }

    // Assigned patients
    @GetMapping
    public List<VeterinarianPatientResponse> getMyPatients() {

        return patientService.getMyPatients();
    }

    // Historical patient identities
    @GetMapping("/history")
    public List<VeterinarianPatientIdentityResponse>
            getMyHistoricalPatients() {

        return patientService.getMyHistoricalPatients()
                .stream()
                .map(patient ->
                        new VeterinarianPatientIdentityResponse(
                                patient.animalId(),
                                patient.animalName()
                        ))
                .toList();
    }

    // Individual patient details
    @GetMapping("/{animalId}")
    public VeterinarianPatientDetailsResponse getMyPatientDetails(
            @PathVariable Long animalId) {

        return patientService.getMyPatientDetails(animalId);
    }

    // Secure Digital Health Passport
    @GetMapping("/{animalId}/health-passport")
    public ResponseEntity<VeterinarianHealthPassportResponse>
            getMyPatientHealthPassport(
                    @PathVariable Long animalId) {

        VeterinarianHealthPassportResponse response =
                healthPassportService.getHealthPassport(animalId);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(response);
    }
}
