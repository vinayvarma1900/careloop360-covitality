package com.animal360.backend.repository;

import com.animal360.backend.entity.PharmacyProduct;
import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

import java.util.List;

public interface PharmacyProductRepository
        extends JpaRepository<PharmacyProduct, Long> {

    List<PharmacyProduct> findByPharmacyId(Long pharmacyId);

    List<PharmacyProduct> findByIsAvailableTrue();

    List<PharmacyProduct> findByPharmacyIdAndIsAvailableTrue(
            Long pharmacyId);

    List<PharmacyProduct> findByCategoryIgnoreCaseAndIsAvailableTrue(
            String category);

    List<PharmacyProduct> findByProductNameContainingIgnoreCaseAndIsAvailableTrue(
            String productName);

    List<PharmacyProduct> findByIsAvailableTrueAndStockQuantityGreaterThan(
            Integer stockQuantity);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
            @Query("SELECT p FROM PharmacyProduct p WHERE p.productId = :productId")
            Optional<PharmacyProduct> findByIdForUpdate(
                    @Param("productId") Long productId);
}