
package com.animal360.backend.controller;

import com.animal360.backend.entity.AdoptionApplication;
import com.animal360.backend.entity.AdoptionListing;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.AdoptionApplicationService;
import com.animal360.backend.service.AdoptionListingService;
import com.animal360.backend.service.CurrentUserService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/adoption-applications")
public class AdoptionApplicationController {

    private final AdoptionApplicationService applicationService;
    private final AdoptionListingService listingService;
    private final CurrentUserService currentUserService;

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "PENDING",
            "APPROVED",
            "REJECTED"
    );

    public AdoptionApplicationController(
            AdoptionApplicationService applicationService,
            AdoptionListingService listingService,
            CurrentUserService currentUserService) {

        this.applicationService = applicationService;
        this.listingService = listingService;
        this.currentUserService = currentUserService;
    }

    // APPLY FOR ADOPTION
    @PostMapping
    @PreAuthorize("hasRole('OWNER')")
    public AdoptionApplication submitApplication(
            @RequestBody AdoptionApplication application) {

        if (application.getListingId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Adoption listing ID is required");
        }

        AdoptionListing listing = listingService
                .getListingById(application.getListingId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Adoption listing not found"));

        if (!"AVAILABLE".equals(listing.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This animal is not available for adoption");
        }

        User currentUser = currentUserService.getCurrentUser();

        application.setApplicantId(currentUser.getUserId());
        application.setApplicationStatus("PENDING");

        return applicationService.submitApplication(application);
    }

    // VIEW MY APPLICATIONS
    @GetMapping("/mine")
    @PreAuthorize("hasRole('OWNER')")
    public List<AdoptionApplication> getMyApplications() {

        User currentUser = currentUserService.getCurrentUser();

        return applicationService.getApplicationsByUser(
                currentUser.getUserId());
    }

    // VIEW APPLICATIONS FOR A LISTING - ADMIN ONLY
    @GetMapping("/listing/{listingId}")
    @PreAuthorize("hasRole('ADMIN')")
    public List<AdoptionApplication> getApplicationsByListing(
            @PathVariable Long listingId) {

        return applicationService.getApplicationsByListing(listingId);
    }

    // UPDATE APPLICATION STATUS - ADMIN ONLY
    @PutMapping("/{applicationId}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public AdoptionApplication updateApplicationStatus(
            @PathVariable Long applicationId,
            @RequestParam String status) {

        if (!ALLOWED_STATUSES.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid application status");
        }

        AdoptionApplication application = applicationService
                .getApplicationById(applicationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Adoption application not found"));

        application.setApplicationStatus(status);

        return applicationService.updateApplication(application);
    }
}
