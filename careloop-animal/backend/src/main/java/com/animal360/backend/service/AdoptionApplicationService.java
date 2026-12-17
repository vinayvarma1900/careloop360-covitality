
package com.animal360.backend.service;

import com.animal360.backend.entity.AdoptionApplication;
import com.animal360.backend.repository.AdoptionApplicationRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class AdoptionApplicationService {

    private final AdoptionApplicationRepository adoptionApplicationRepository;

    public AdoptionApplicationService(
            AdoptionApplicationRepository adoptionApplicationRepository) {
        this.adoptionApplicationRepository = adoptionApplicationRepository;
    }

    public List<AdoptionApplication> getApplicationsByUser(Long userId) {
        return adoptionApplicationRepository.findByApplicantId(userId);
    }

    public List<AdoptionApplication> getApplicationsByListing(Long listingId) {
        return adoptionApplicationRepository.findByListingId(listingId);
    }

    public Optional<AdoptionApplication> getApplicationById(Long applicationId) {
        return adoptionApplicationRepository.findById(applicationId);
    }

    public AdoptionApplication submitApplication(AdoptionApplication application) {
        return adoptionApplicationRepository.save(application);
    }

    public AdoptionApplication updateApplication(AdoptionApplication application) {
        return adoptionApplicationRepository.save(application);
    }
}
