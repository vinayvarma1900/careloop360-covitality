
package com.animal360.backend.repository;

import com.animal360.backend.entity.AdoptionListing;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AdoptionListingRepository extends JpaRepository<AdoptionListing, Long> {

    List<AdoptionListing> findByStatus(String status);

    List<AdoptionListing> findBySpeciesId(Long speciesId);

}
