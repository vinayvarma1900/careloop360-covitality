package com.animal360.backend.controller;

import com.animal360.backend.dto.PharmacyOrderRequest;
import com.animal360.backend.entity.PharmacyOrder;
import com.animal360.backend.entity.OrderItem;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.PharmacyOrderService;
import com.animal360.backend.service.CurrentUserService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/pharmacy-orders")
public class PharmacyOrderController {

    private final PharmacyOrderService pharmacyOrderService;
    private final CurrentUserService currentUserService;

    public PharmacyOrderController(
            PharmacyOrderService pharmacyOrderService,
            CurrentUserService currentUserService) {

        this.pharmacyOrderService = pharmacyOrderService;
        this.currentUserService = currentUserService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('OWNER')")
    public PharmacyOrder placeOrder(
            @RequestBody PharmacyOrderRequest request) {

        User user = currentUserService.getCurrentUser();

        return pharmacyOrderService.placeOrder(
                user.getUserId(), request);
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('OWNER')")
    public List<PharmacyOrder> getMyOrders() {

        User user = currentUserService.getCurrentUser();

        return pharmacyOrderService.getOrdersByUser(
                user.getUserId());
    }

    @GetMapping("/{orderId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public PharmacyOrder getOrderById(
            @PathVariable Long orderId) {

        return checkOrderAccess(orderId);
    }

    @GetMapping("/{orderId}/items")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<OrderItem> getOrderItems(
            @PathVariable Long orderId) {

        checkOrderAccess(orderId);

        return pharmacyOrderService.getOrderItems(orderId);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PharmacyOrder> getAllOrders() {

        return pharmacyOrderService.getAllOrders();
    }

    private PharmacyOrder checkOrderAccess(Long orderId) {

        User user = currentUserService.getCurrentUser();

        PharmacyOrder order = pharmacyOrderService
                .getOrderById(orderId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Order not found"));

        boolean isAdmin = "ADMIN".equals(
                String.valueOf(user.getRole()));

        if (!isAdmin && !Objects.equals(
                order.getUserId(), user.getUserId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not have access to this order");
        }

        return order;
    }
}