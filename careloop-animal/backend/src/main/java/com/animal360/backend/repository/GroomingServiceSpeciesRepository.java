package com.animal360.backend.repository;

import com.animal360.backend.entity.GroomingServiceSpecies;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GroomingServiceSpeciesRepository
        extends JpaRepository<GroomingServiceSpecies, Long> {

    List<GroomingServiceSpecies> findByServiceId(
            Long serviceId);

    List<GroomingServiceSpecies> findBySpeciesId(
            Long speciesId);

    boolean existsByServiceIdAndSpeciesId(
            Long serviceId, Long speciesId);
}