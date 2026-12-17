package com.animal360.backend.controller;

import com.animal360.backend.entity.GroomingService;
import com.animal360.backend.service.GroomingCatalogueService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/grooming-services")
public class GroomingCatalogueController {

    private final GroomingCatalogueService catalogueService;

    public GroomingCatalogueController(
            GroomingCatalogueService catalogueService) {

        this.catalogueService = catalogueService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingService> getAvailableServices() {

        return catalogueService.getAvailableServices();
    }

    @GetMapping("/{serviceId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public GroomingService getServiceById(
            @PathVariable Long serviceId) {

        return catalogueService
                .getAvailableServiceById(serviceId);
    }

    @GetMapping("/provider/{providerId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingService> getServicesByProvider(
            @PathVariable Long providerId) {

        return catalogueService
                .getServicesByProvider(providerId);
    }

    @GetMapping("/species/{speciesId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingService> getServicesBySpecies(
            @PathVariable Long speciesId) {

        return catalogueService
                .getServicesBySpecies(speciesId);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<GroomingService> searchServices(
            @RequestParam String name) {

        return catalogueService.searchServices(name);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<GroomingService> getAllServices() {

        return catalogueService.getAllServices();
    }
}