
package com.animal360.backend.repository;

import com.animal360.backend.entity.AdoptionApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AdoptionApplicationRepository extends JpaRepository<AdoptionApplication, Long> {

    List<AdoptionApplication> findByApplicantId(Long applicantId);

    List<AdoptionApplication> findByListingId(Long listingId);

}
