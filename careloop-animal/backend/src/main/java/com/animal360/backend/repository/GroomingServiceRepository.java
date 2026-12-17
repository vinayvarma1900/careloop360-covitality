package com.animal360.backend.repository;

import com.animal360.backend.entity.GroomingService;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GroomingServiceRepository
        extends JpaRepository<GroomingService, Long> {

    List<GroomingService> findByIsAvailableTrue();

    List<GroomingService> findByProviderIdAndIsAvailableTrue(
            Long providerId);

    List<GroomingService> findByServiceNameContainingIgnoreCaseAndIsAvailableTrue(
            String serviceName);

    List<GroomingService> findByProviderId(
            Long providerId);
}