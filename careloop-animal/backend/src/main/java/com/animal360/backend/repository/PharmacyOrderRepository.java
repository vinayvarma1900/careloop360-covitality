package com.animal360.backend.repository;

import com.animal360.backend.entity.PharmacyOrder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PharmacyOrderRepository
        extends JpaRepository<PharmacyOrder, Long> {

    List<PharmacyOrder> findByUserId(Long userId);

    List<PharmacyOrder> findByAnimalId(Long animalId);

    List<PharmacyOrder> findByPharmacyId(Long pharmacyId);

    List<PharmacyOrder> findByOrderStatus(String orderStatus);

    List<PharmacyOrder> findByPaymentStatus(String paymentStatus);

    List<PharmacyOrder> findByUserIdOrderByOrderDateDesc(
            Long userId);

    List<PharmacyOrder> findByPharmacyIdAndOrderStatus(
            Long pharmacyId,
            String orderStatus);

    boolean existsByOrderIdAndUserId(
            Long orderId,
            Long userId);
}