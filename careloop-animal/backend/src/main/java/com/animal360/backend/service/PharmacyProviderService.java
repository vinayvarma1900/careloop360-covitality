package com.animal360.backend.service;

import com.animal360.backend.entity.PharmacyProvider;
import com.animal360.backend.repository.PharmacyProviderRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class PharmacyProviderService {

    private final PharmacyProviderRepository pharmacyProviderRepository;

    public PharmacyProviderService(
            PharmacyProviderRepository pharmacyProviderRepository) {

        this.pharmacyProviderRepository = pharmacyProviderRepository;
    }

    public List<PharmacyProvider> getAllPharmacies() {
        return pharmacyProviderRepository.findAll();
    }

    public List<PharmacyProvider> getVerifiedPharmacies() {
        return pharmacyProviderRepository
                .findByVerificationStatus("VERIFIED");
    }

    public Optional<PharmacyProvider> getPharmacyById(
            Long pharmacyId) {

        return pharmacyProviderRepository.findById(pharmacyId);
    }

    public Optional<PharmacyProvider> getPharmacyByUserId(
            Long userId) {

        return pharmacyProviderRepository.findByUserId(userId);
    }

    public List<PharmacyProvider> getVerifiedPharmaciesByCity(
            String city) {

        return pharmacyProviderRepository
                .findByCityIgnoreCaseAndVerificationStatus(
                        city, "VERIFIED");
    }

    public List<PharmacyProvider> searchVerifiedPharmacies(
            String businessName) {

        return pharmacyProviderRepository
                .findByBusinessNameContainingIgnoreCaseAndVerificationStatus(
                        businessName, "VERIFIED");
    }

    public boolean isPharmacyVerified(Long pharmacyId) {

        if (pharmacyId == null) {
            return false;
        }

        return pharmacyProviderRepository.findById(pharmacyId)
                .map(pharmacy ->
                        "VERIFIED".equals(
                                pharmacy.getVerificationStatus()))
                .orElse(false);
    }
}