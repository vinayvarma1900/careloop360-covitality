
package com.animal360.backend.service;

import com.animal360.backend.entity.AdoptionListing;
import com.animal360.backend.repository.AdoptionListingRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class AdoptionListingService {

    private final AdoptionListingRepository adoptionListingRepository;

    public AdoptionListingService(AdoptionListingRepository adoptionListingRepository) {
        this.adoptionListingRepository = adoptionListingRepository;
    }

    public List<AdoptionListing> getAllListings() {
        return adoptionListingRepository.findAll();
    }

    public List<AdoptionListing> getAvailableListings() {
        return adoptionListingRepository.findByStatus("AVAILABLE");
    }

    public List<AdoptionListing> getListingsBySpecies(Long speciesId) {
        return adoptionListingRepository.findBySpeciesId(speciesId);
    }

    public Optional<AdoptionListing> getListingById(Long listingId) {
        return adoptionListingRepository.findById(listingId);
    }

    public AdoptionListing createListing(AdoptionListing listing) {
        return adoptionListingRepository.save(listing);
    }

    public AdoptionListing updateListing(AdoptionListing listing) {
        return adoptionListingRepository.save(listing);
    }

    public void deleteListing(Long listingId) {
        adoptionListingRepository.deleteById(listingId);
    }
}
