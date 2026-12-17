
package com.animal360.backend.controller;

import com.animal360.backend.entity.AdoptionListing;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.AdoptionListingService;
import com.animal360.backend.service.CurrentUserService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/adoption-listings")
public class AdoptionListingController {

    private final AdoptionListingService adoptionListingService;
    private final CurrentUserService currentUserService;

    public AdoptionListingController(
            AdoptionListingService adoptionListingService,
            CurrentUserService currentUserService) {

        this.adoptionListingService = adoptionListingService;
        this.currentUserService = currentUserService;
    }

    // VIEW AVAILABLE ADOPTION LISTINGS
    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<AdoptionListing> getAvailableListings() {

        return adoptionListingService.getAvailableListings();
    }

    // VIEW LISTINGS BY SPECIES
    @GetMapping("/species/{speciesId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<AdoptionListing> getListingsBySpecies(
            @PathVariable Long speciesId) {

        return adoptionListingService.getListingsBySpecies(speciesId);
    }

    // VIEW A SINGLE LISTING
    @GetMapping("/{listingId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public AdoptionListing getListingById(
            @PathVariable Long listingId) {

        return adoptionListingService.getListingById(listingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Adoption listing not found"));
    }

    // CREATE ADOPTION LISTING - ADMIN ONLY
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public AdoptionListing createListing(
            @RequestBody AdoptionListing listing) {

        if (listing.getSpeciesId() == null ||
                listing.getLocation() == null ||
                listing.getLocation().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Species and location are required");
        }

        User currentUser = currentUserService.getCurrentUser();

        listing.setOrganizationId(currentUser.getUserId());
        listing.setStatus("AVAILABLE");

        return adoptionListingService.createListing(listing);
    }

    // UPDATE ADOPTION LISTING - ADMIN ONLY
    @PutMapping("/{listingId}")
    @PreAuthorize("hasRole('ADMIN')")
    public AdoptionListing updateListing(
            @PathVariable Long listingId,
            @RequestBody AdoptionListing updatedListing) {

        AdoptionListing existingListing =
                adoptionListingService.getListingById(listingId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Adoption listing not found"));

        existingListing.setAnimalName(updatedListing.getAnimalName());
        existingListing.setSpeciesId(updatedListing.getSpeciesId());
        existingListing.setBreed(updatedListing.getBreed());
        existingListing.setAgeDescription(
                updatedListing.getAgeDescription());
        existingListing.setGender(updatedListing.getGender());
        existingListing.setDescription(updatedListing.getDescription());
        existingListing.setHealthStatus(updatedListing.getHealthStatus());
        existingListing.setLocation(updatedListing.getLocation());
        existingListing.setImageUrl(updatedListing.getImageUrl());
        existingListing.setStatus(updatedListing.getStatus());

        return adoptionListingService.updateListing(existingListing);
    }

    // DELETE ADOPTION LISTING - ADMIN ONLY
    @DeleteMapping("/{listingId}")
    @PreAuthorize("hasRole('ADMIN')")
    public String deleteListing(@PathVariable Long listingId) {

        adoptionListingService.getListingById(listingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Adoption listing not found"));

        adoptionListingService.deleteListing(listingId);

        return "Adoption listing deleted successfully";
    }
}
