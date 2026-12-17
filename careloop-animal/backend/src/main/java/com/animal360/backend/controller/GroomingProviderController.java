package com.animal360.backend.controller;

import com.animal360.backend.entity.GroomingProvider;
import com.animal360.backend.service.GroomingProviderService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/grooming-providers")
public class GroomingProviderController {

    private final GroomingProviderService providerService;

    public GroomingProviderController(
            GroomingProviderService providerService) {

        this.providerService = providerService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingProvider> getVerifiedProviders() {

        return providerService.getVerifiedProviders();
    }

    @GetMapping("/{providerId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public GroomingProvider getProviderById(
            @PathVariable Long providerId) {

        return providerService
                .getVerifiedProviderById(providerId);
    }

    @GetMapping("/city")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingProvider> getProvidersByCity(
            @RequestParam String city) {

        return providerService.getProvidersByCity(city);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingProvider> searchProviders(
            @RequestParam String name) {

        return providerService.searchProviders(name);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<GroomingProvider> getAllProviders() {

        return providerService.getAllProviders();
    }
}