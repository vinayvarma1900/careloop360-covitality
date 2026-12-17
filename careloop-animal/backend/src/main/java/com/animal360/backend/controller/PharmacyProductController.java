package com.animal360.backend.controller;

import com.animal360.backend.entity.PharmacyProduct;
import com.animal360.backend.service.PharmacyProductService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/pharmacy-products")
public class PharmacyProductController {

    private final PharmacyProductService pharmacyProductService;

    public PharmacyProductController(
            PharmacyProductService pharmacyProductService) {

        this.pharmacyProductService = pharmacyProductService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProduct> getAvailableProducts() {

        return pharmacyProductService.getAvailableProducts();
    }

    @GetMapping("/{productId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public PharmacyProduct getProductById(
            @PathVariable Long productId) {

        return pharmacyProductService
                .getProductById(productId)
                .filter(product ->
                        Boolean.TRUE.equals(product.getIsAvailable()))
                .filter(pharmacyProductService::isFromVerifiedPharmacy)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Available product not found"));
    }

    @GetMapping("/pharmacy/{pharmacyId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProduct> getProductsByPharmacy(
            @PathVariable Long pharmacyId) {

        return pharmacyProductService
                .getProductsByPharmacy(pharmacyId);
    }

    @GetMapping("/category")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProduct> getProductsByCategory(
            @RequestParam String category) {

        return pharmacyProductService
                .getProductsByCategory(category);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProduct> searchProducts(
            @RequestParam String name) {

        return pharmacyProductService.searchProducts(name);
    }

    @GetMapping("/in-stock")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<PharmacyProduct> getInStockProducts() {

        return pharmacyProductService.getInStockProducts();
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PharmacyProduct> getAllProducts() {

        return pharmacyProductService.getAllProducts();
    }
}