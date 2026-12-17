package com.animal360.backend.dto;

public record OrderItemRequest(
        Long productId,
        Integer quantity
) {
}