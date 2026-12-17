package com.animal360.backend.service;

import com.animal360.backend.entity.PharmacyProduct;
import com.animal360.backend.repository.PharmacyProductRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class PharmacyProductService {

    private final PharmacyProductRepository pharmacyProductRepository;
    private final PharmacyProviderService pharmacyProviderService;

    public PharmacyProductService(
            PharmacyProductRepository pharmacyProductRepository,
            PharmacyProviderService pharmacyProviderService) {

        this.pharmacyProductRepository = pharmacyProductRepository;
        this.pharmacyProviderService = pharmacyProviderService;
    }

    public List<PharmacyProduct> getAllProducts() {
        return pharmacyProductRepository.findAll();
    }

    public List<PharmacyProduct> getAvailableProducts() {
        return pharmacyProductRepository
                .findByIsAvailableTrue()
                .stream()
                .filter(this::isFromVerifiedPharmacy)
                .toList();
    }

    public Optional<PharmacyProduct> getProductById(Long productId) {
        return pharmacyProductRepository.findById(productId);
    }

    public List<PharmacyProduct> getProductsByPharmacy(
            Long pharmacyId) {

        if (!pharmacyProviderService.isPharmacyVerified(pharmacyId)) {
            return List.of();
        }

        return pharmacyProductRepository
                .findByPharmacyIdAndIsAvailableTrue(pharmacyId);
    }

    public List<PharmacyProduct> getProductsByCategory(
            String category) {

        return pharmacyProductRepository
                .findByCategoryIgnoreCaseAndIsAvailableTrue(category)
                .stream()
                .filter(this::isFromVerifiedPharmacy)
                .toList();
    }

    public List<PharmacyProduct> searchProducts(String productName) {

        return pharmacyProductRepository
                .findByProductNameContainingIgnoreCaseAndIsAvailableTrue(
                        productName)
                .stream()
                .filter(this::isFromVerifiedPharmacy)
                .toList();
    }

    public List<PharmacyProduct> getInStockProducts() {

        return pharmacyProductRepository
                .findByIsAvailableTrueAndStockQuantityGreaterThan(0)
                .stream()
                .filter(this::isFromVerifiedPharmacy)
                .toList();
    }

    public boolean isFromVerifiedPharmacy(PharmacyProduct product) {

        return pharmacyProviderService.isPharmacyVerified(
                product.getPharmacyId());
    }

    public boolean isProductPurchasable(PharmacyProduct product) {

        return Boolean.TRUE.equals(product.getIsAvailable())
                && Boolean.FALSE.equals(product.getRequiresPrescription())
                && product.getStockQuantity() != null
                && product.getStockQuantity() > 0
                && isFromVerifiedPharmacy(product);
    }
}