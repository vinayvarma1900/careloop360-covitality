package com.animal360.backend.service;

import com.animal360.backend.entity.GroomingProvider;
import com.animal360.backend.repository.GroomingProviderRepository;

import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class GroomingProviderService {

    private final GroomingProviderRepository providerRepository;

    public GroomingProviderService(
            GroomingProviderRepository providerRepository) {

        this.providerRepository = providerRepository;
    }

    public List<GroomingProvider> getVerifiedProviders() {

        return providerRepository.findByVerificationStatus(
                "VERIFIED");
    }

    public GroomingProvider getVerifiedProviderById(
            Long providerId) {

        GroomingProvider provider = providerRepository
                .findById(providerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grooming provider not found"));

        if (!"VERIFIED".equals(provider.getVerificationStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Grooming provider is unavailable");
        }

        return provider;
    }

    public List<GroomingProvider> getProvidersByCity(
            String city) {

        return providerRepository
                .findByCityIgnoreCaseAndVerificationStatus(
                        city.trim(), "VERIFIED");
    }

    public List<GroomingProvider> searchProviders(
            String name) {

        return providerRepository
                .findByBusinessNameContainingIgnoreCaseAndVerificationStatus(
                        name.trim(), "VERIFIED");
    }

    public List<GroomingProvider> getAllProviders() {

        return providerRepository.findAll();
    }
}