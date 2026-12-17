
package com.animal360.backend.controller;

import com.animal360.backend.dto.VeterinarianResponse;
import com.animal360.backend.entity.Veterinarian;
import com.animal360.backend.repository.UserRepository;
import com.animal360.backend.service.VeterinarianService;
import com.animal360.backend.service.CurrentUserService;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/veterinarians")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public class VeterinarianController {

    private final VeterinarianService veterinarianService;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public VeterinarianController(
            VeterinarianService veterinarianService,
            UserRepository userRepository,
            CurrentUserService currentUserService) {

        this.veterinarianService = veterinarianService;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<List<VeterinarianResponse>>
            getVerifiedVeterinarians() {

        checkDirectoryAccess();

        return directoryResponse(
                veterinarianService.getVerifiedVeterinarians());
    }

    @GetMapping("/clinic/{clinicId}")
    public ResponseEntity<List<VeterinarianResponse>>
            getVeterinariansByClinic(
                    @PathVariable Long clinicId) {

        checkDirectoryAccess();

        if (clinicId == null || clinicId <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid clinic ID");
        }

        return directoryResponse(
                veterinarianService
                        .getVeterinariansByClinic(clinicId));
    }

    private void checkDirectoryAccess() {

        String role = currentUserService
                .getCurrentUser()
                .getRole();

        if (!"OWNER".equals(role)
                && !"ADMIN".equals(role)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Directory access denied");
        }
    }

    private ResponseEntity<List<VeterinarianResponse>>
            directoryResponse(List<Veterinarian> veterinarians) {

        List<VeterinarianResponse> responses =
                new ArrayList<>();

        for (Veterinarian veterinarian : veterinarians) {

            Optional<VeterinarianResponse> response =
                    toResponse(veterinarian);

            if (response.isPresent()) {
                responses.add(response.get());
            }
        }

        responses.sort((first, second) ->
                Long.compare(first.vetId(), second.vetId()));

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(responses);
    }

    private Optional<VeterinarianResponse> toResponse(
            Veterinarian veterinarian) {

        return userRepository
                .findById(veterinarian.getUserId())
                .filter(user ->
                        "VETERINARIAN".equals(user.getRole()))
                .map(user -> new VeterinarianResponse(
                        veterinarian.getVetId(),
                        user.getFullName(),
                        veterinarian.getQualification(),
                        veterinarian.getSpecialization(),
                        veterinarian.getExperienceYears(),
                        veterinarian.getVerificationStatus()
                ));
    }
}
