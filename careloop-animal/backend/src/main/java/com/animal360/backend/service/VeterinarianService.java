package com.animal360.backend.service;

import com.animal360.backend.entity.Veterinarian;
import com.animal360.backend.repository.VeterinarianRepository;
import com.animal360.backend.repository.ClinicVeterinarianRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class VeterinarianService {

    private final VeterinarianRepository veterinarianRepository;
    private final ClinicVeterinarianRepository clinicVeterinarianRepository;
    private final ClinicService clinicService;

    public VeterinarianService(
            VeterinarianRepository veterinarianRepository,
            ClinicVeterinarianRepository clinicVeterinarianRepository,
            ClinicService clinicService) {

        this.veterinarianRepository = veterinarianRepository;
        this.clinicVeterinarianRepository = clinicVeterinarianRepository;
        this.clinicService = clinicService;
    }

    public List<Veterinarian> getAllVeterinarians() {
        return veterinarianRepository.findAll();
    }

    public List<Veterinarian> getVerifiedVeterinarians() {
        return veterinarianRepository
                .findByVerificationStatus("VERIFIED");
    }

    public Optional<Veterinarian> getVeterinarianById(Long vetId) {
        return veterinarianRepository.findById(vetId);
    }

    public Optional<Veterinarian> getVeterinarianByUserId(Long userId) {
        return veterinarianRepository.findByUserId(userId);
    }

    public List<Veterinarian> searchBySpecialization(
            String specialization) {

        return veterinarianRepository
                .findBySpecializationContainingIgnoreCaseAndVerificationStatus(
                        specialization, "VERIFIED"
                );
    }

    public List<Veterinarian> getVeterinariansByClinic(Long clinicId) {

    if (!clinicService.isClinicVerified(clinicId)) {
        return List.of();
    }

    List<Long> vetIds = clinicVeterinarianRepository
            .findByClinicId(clinicId)
            .stream()
            .map(mapping -> mapping.getVetId())
            .distinct()
            .toList();

    return veterinarianRepository.findAllById(vetIds)
            .stream()
            .filter(vet ->
                    "VERIFIED".equals(vet.getVerificationStatus()))
            .toList();
}

    public boolean isVeterinarianVerified(Long vetId) {
        return veterinarianRepository.findById(vetId)
                .map(vet ->
                        "VERIFIED".equals(vet.getVerificationStatus()))
                .orElse(false);
    }

    public boolean isVeterinarianAssociatedWithClinic(
            Long vetId,
            Long clinicId) {

        return clinicService.isClinicVerified(clinicId)
                && isVeterinarianVerified(vetId)
                && clinicVeterinarianRepository
                        .existsByClinicIdAndVetId(clinicId, vetId);
    }
}