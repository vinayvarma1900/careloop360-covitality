package com.animal360.backend.dto;

import java.util.List;

public record PharmacyOrderRequest(
        Long pharmacyId,
        Long animalId,
        String deliveryAddress,
        List<OrderItemRequest> items
) {
}