package com.animal360.backend.controller;

import com.animal360.backend.entity.DiagnosticService;
import com.animal360.backend.service.DiagnosticServiceService;
import com.animal360.backend.service.ClinicService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/diagnostic-services")
public class DiagnosticServiceController {

    private final DiagnosticServiceService diagnosticServiceService;
    private final ClinicService clinicService;

    public DiagnosticServiceController(
            DiagnosticServiceService diagnosticServiceService,
            ClinicService clinicService) {

        this.diagnosticServiceService = diagnosticServiceService;
        this.clinicService = clinicService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<DiagnosticService> getAvailableServices() {
        return diagnosticServiceService.getAvailableServices();
    }

    @GetMapping("/{serviceId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public DiagnosticService getServiceById(
            @PathVariable Long serviceId) {

        return diagnosticServiceService.getServiceById(serviceId)
                .filter(service ->
                        Boolean.TRUE.equals(service.getAvailability()))
                .filter(service ->
                        clinicService.isClinicVerified(service.getClinicId()))
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Available diagnostic service not found"
                        ));
    }

    @GetMapping("/clinic/{clinicId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<DiagnosticService> getServicesByClinic(
            @PathVariable Long clinicId) {

        return diagnosticServiceService
                .getAvailableServicesByClinic(clinicId);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<DiagnosticService> searchServices(
            @RequestParam String name) {

        return diagnosticServiceService
                .searchAvailableServices(name);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<DiagnosticService> getAllServices() {
        return diagnosticServiceService.getAllServices();
    }
}