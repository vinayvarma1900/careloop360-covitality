package com.animal360.backend.service;

import com.animal360.backend.entity.Clinic;
import com.animal360.backend.repository.ClinicRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ClinicService {

    private final ClinicRepository clinicRepository;

    public ClinicService(ClinicRepository clinicRepository) {
        this.clinicRepository = clinicRepository;
    }

    public List<Clinic> getAllClinics() {
        return clinicRepository.findAll();
    }

    public List<Clinic> getVerifiedClinics() {
        return clinicRepository.findByVerificationStatus("VERIFIED");
    }

    public Optional<Clinic> getClinicById(Long clinicId) {
        return clinicRepository.findById(clinicId);
    }

    public List<Clinic> getVerifiedClinicsByCity(String city) {
        return clinicRepository
                .findByCityIgnoreCaseAndVerificationStatus(
                        city, "VERIFIED"
                );
    }

    public List<Clinic> searchVerifiedClinics(String clinicName) {
        return clinicRepository
                .findByClinicNameContainingIgnoreCase(clinicName)
                .stream()
                .filter(clinic ->
                        "VERIFIED".equals(clinic.getVerificationStatus()))
                .toList();
    }

    public boolean isClinicVerified(Long clinicId) {
        return clinicRepository.findById(clinicId)
                .map(clinic ->
                        "VERIFIED".equals(clinic.getVerificationStatus()))
                .orElse(false);
    }
}