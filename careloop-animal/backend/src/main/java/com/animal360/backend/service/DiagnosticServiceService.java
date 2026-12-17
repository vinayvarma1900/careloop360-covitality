package com.animal360.backend.service;

import com.animal360.backend.entity.DiagnosticService;
import com.animal360.backend.repository.DiagnosticServiceRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class DiagnosticServiceService {

    private final DiagnosticServiceRepository diagnosticServiceRepository;
    private final ClinicService clinicService;

    public DiagnosticServiceService(
            DiagnosticServiceRepository diagnosticServiceRepository,
            ClinicService clinicService) {

        this.diagnosticServiceRepository = diagnosticServiceRepository;
        this.clinicService = clinicService;
    }

    public List<DiagnosticService> getAllServices() {
        return diagnosticServiceRepository.findAll();
    }

    public List<DiagnosticService> getAvailableServices() {
        return diagnosticServiceRepository
                .findByAvailabilityTrue()
                .stream()
                .filter(service ->
                        clinicService.isClinicVerified(service.getClinicId()))
                .toList();
    }

    public Optional<DiagnosticService> getServiceById(Long serviceId) {
        return diagnosticServiceRepository.findById(serviceId);
    }

    public List<DiagnosticService> getAvailableServicesByClinic(
            Long clinicId) {

        if (!clinicService.isClinicVerified(clinicId)) {
            return List.of();
        }

        return diagnosticServiceRepository
                .findByClinicIdAndAvailabilityTrue(clinicId);
    }

    public List<DiagnosticService> searchAvailableServices(
            String serviceName) {

        return diagnosticServiceRepository
                .findByServiceNameContainingIgnoreCaseAndAvailabilityTrue(
                        serviceName)
                .stream()
                .filter(service ->
                        clinicService.isClinicVerified(service.getClinicId()))
                .toList();
    }

    public boolean isServiceAvailableAtClinic(
            Long serviceId,
            Long clinicId) {

        return clinicService.isClinicVerified(clinicId)
                && diagnosticServiceRepository
                        .existsByServiceIdAndClinicIdAndAvailabilityTrue(
                                serviceId, clinicId);
    }
}