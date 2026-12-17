package com.animal360.backend.service;

import com.animal360.backend.entity.GroomingService;
import com.animal360.backend.repository.GroomingServiceRepository;
import com.animal360.backend.repository.GroomingProviderRepository;
import com.animal360.backend.repository.GroomingServiceSpeciesRepository;

import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class GroomingCatalogueService {

    private final GroomingServiceRepository serviceRepository;
    private final GroomingProviderRepository providerRepository;
    private final GroomingServiceSpeciesRepository speciesRepository;

    public GroomingCatalogueService(
            GroomingServiceRepository serviceRepository,
            GroomingProviderRepository providerRepository,
            GroomingServiceSpeciesRepository speciesRepository) {

        this.serviceRepository = serviceRepository;
        this.providerRepository = providerRepository;
        this.speciesRepository = speciesRepository;
    }

    private List<GroomingService> filterVerifiedProviders(
            List<GroomingService> services) {

        Set<Long> verifiedProviderIds = providerRepository
                .findByVerificationStatus("VERIFIED")
                .stream()
                .map(provider -> provider.getProviderId())
                .collect(Collectors.toSet());

        return services.stream()
                .filter(service -> verifiedProviderIds.contains(
                        service.getProviderId()))
                .toList();
    }

    public List<GroomingService> getAvailableServices() {

        return filterVerifiedProviders(
                serviceRepository.findByIsAvailableTrue());
    }

    public GroomingService getAvailableServiceById(Long serviceId) {

        GroomingService service = serviceRepository
                .findById(serviceId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grooming service not found"));

        if (!Boolean.TRUE.equals(service.getIsAvailable())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Grooming service is unavailable");
        }

        if (filterVerifiedProviders(List.of(service)).isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Grooming provider is unavailable");
        }

        return service;
    }

    public List<GroomingService> getServicesByProvider(
            Long providerId) {

        return filterVerifiedProviders(
                serviceRepository
                        .findByProviderIdAndIsAvailableTrue(providerId));
    }

    public List<GroomingService> searchServices(String name) {

        return filterVerifiedProviders(
                serviceRepository
                        .findByServiceNameContainingIgnoreCaseAndIsAvailableTrue(
                                name.trim()));
    }

    public List<GroomingService> getServicesBySpecies(
            Long speciesId) {

        Set<Long> compatibleServiceIds = speciesRepository
                .findBySpeciesId(speciesId)
                .stream()
                .map(mapping -> mapping.getServiceId())
                .collect(Collectors.toSet());

        return getAvailableServices()
                .stream()
                .filter(service -> compatibleServiceIds.contains(
                        service.getServiceId()))
                .toList();
    }

    public boolean isSpeciesCompatible(
            Long serviceId, Long speciesId) {

        return speciesRepository.existsByServiceIdAndSpeciesId(
                serviceId, speciesId);
    }

    public List<GroomingService> getAllServices() {

        return serviceRepository.findAll();
    }
}