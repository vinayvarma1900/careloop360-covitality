package com.animal360.backend.controller;

import com.animal360.backend.entity.PharmacyProvider;
import com.animal360.backend.service.PharmacyProviderService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/pharmacies")
public class PharmacyProviderController {

    private final PharmacyProviderService pharmacyProviderService;

    public PharmacyProviderController(
            PharmacyProviderService pharmacyProviderService) {

        this.pharmacyProviderService = pharmacyProviderService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProvider> getVerifiedPharmacies() {

        return pharmacyProviderService.getVerifiedPharmacies();
    }

    @GetMapping("/{pharmacyId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public PharmacyProvider getPharmacyById(
            @PathVariable Long pharmacyId) {

        return pharmacyProviderService
                .getPharmacyById(pharmacyId)
                .filter(pharmacy ->
                        "VERIFIED".equals(
                                pharmacy.getVerificationStatus()))
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Verified pharmacy not found"));
    }

    @GetMapping("/city")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProvider> getPharmaciesByCity(
            @RequestParam String city) {

        return pharmacyProviderService
                .getVerifiedPharmaciesByCity(city);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProvider> searchPharmacies(
            @RequestParam String name) {

        return pharmacyProviderService
                .searchVerifiedPharmacies(name);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PharmacyProvider> getAllPharmacies() {

        return pharmacyProviderService.getAllPharmacies();
    }
}