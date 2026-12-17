package com.animal360.backend.controller;

import com.animal360.backend.entity.Clinic;
import com.animal360.backend.service.ClinicService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/clinics")
public class ClinicController {

    private final ClinicService clinicService;

    public ClinicController(ClinicService clinicService) {
        this.clinicService = clinicService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<Clinic> getVerifiedClinics() {
        return clinicService.getVerifiedClinics();
    }

    @GetMapping("/{clinicId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public Clinic getClinicById(@PathVariable Long clinicId) {

        return clinicService.getClinicById(clinicId)
                .filter(clinic ->
                        "VERIFIED".equals(clinic.getVerificationStatus()))
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Verified clinic not found"
                        ));
    }

    @GetMapping("/city")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<Clinic> getClinicsByCity(
            @RequestParam String city) {

        return clinicService.getVerifiedClinicsByCity(city);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<Clinic> searchClinics(
            @RequestParam String name) {

        return clinicService.searchVerifiedClinics(name);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Clinic> getAllClinics() {
        return clinicService.getAllClinics();
    }
}