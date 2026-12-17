package com.animal360.backend.service;

import com.animal360.backend.dto.OrderItemRequest;
import com.animal360.backend.dto.PharmacyOrderRequest;
import com.animal360.backend.entity.PharmacyOrder;
import com.animal360.backend.entity.PharmacyProduct;
import com.animal360.backend.entity.OrderItem;
import com.animal360.backend.repository.PharmacyOrderRepository;
import com.animal360.backend.repository.PharmacyProductRepository;
import com.animal360.backend.repository.OrderItemRepository;
import com.animal360.backend.repository.AnimalRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Map;
import java.util.TreeMap;

@Service
public class PharmacyOrderService {

    private final PharmacyOrderRepository orderRepository;
    private final PharmacyProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;
    private final PharmacyProviderService providerService;
    private final PharmacyProductService productService;
    private final AnimalRepository animalRepository;

    public PharmacyOrderService(
            PharmacyOrderRepository orderRepository,
            PharmacyProductRepository productRepository,
            OrderItemRepository orderItemRepository,
            PharmacyProviderService providerService,
            PharmacyProductService productService,
            AnimalRepository animalRepository) {

        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.orderItemRepository = orderItemRepository;
        this.providerService = providerService;
        this.productService = productService;
        this.animalRepository = animalRepository;
    }

    public List<PharmacyOrder> getAllOrders() {
        return orderRepository.findAll();
    }

    public List<PharmacyOrder> getOrdersByUser(Long userId) {
        return orderRepository
                .findByUserIdOrderByOrderDateDesc(userId);
    }

    public Optional<PharmacyOrder> getOrderById(Long orderId) {
        return orderRepository.findById(orderId);
    }

    public List<OrderItem> getOrderItems(Long orderId) {
        return orderItemRepository.findByOrderId(orderId);
    }

    @Transactional
    public PharmacyOrder placeOrder(
            Long userId,
            PharmacyOrderRequest request) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required");
        }

        if (request == null
                || request.pharmacyId() == null
                || request.deliveryAddress() == null
                || request.deliveryAddress().isBlank()
                || request.items() == null
                || request.items().isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Pharmacy, delivery address and items are required");
        }

        if (!providerService.isPharmacyVerified(
                request.pharmacyId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Pharmacy is not verified");
        }

        if (request.animalId() != null) {

            var animal = animalRepository
                    .findById(request.animalId())
                    .orElseThrow(() ->
                            new ResponseStatusException(
                                    HttpStatus.NOT_FOUND,
                                    "Animal not found"));

            if (!Objects.equals(animal.getOwnerId(), userId)) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You do not own this animal");
            }
        }

        Map<Long, Integer> quantities = new TreeMap<>();

        for (OrderItemRequest item : request.items()) {

            if (item == null
                    || item.productId() == null
                    || item.quantity() == null
                    || item.quantity() <= 0) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid product or quantity");
            }

            try {
                quantities.merge(
                item.productId(),
                item.quantity(),
                (existing, incoming) -> Math.addExact(
                        existing.intValue(),
                        incoming.intValue()));
            } catch (ArithmeticException ex) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Requested quantity is too large");
            }
        }

        BigDecimal totalAmount = BigDecimal.ZERO;

        List<OrderItem> orderItems = new ArrayList<>();

        for (Map.Entry<Long, Integer> entry
                : quantities.entrySet()) {

            Long productId = entry.getKey();
            Integer quantity = entry.getValue();

            PharmacyProduct product = productRepository
                    .findByIdForUpdate(productId)
                    .orElseThrow(() ->
                            new ResponseStatusException(
                                    HttpStatus.NOT_FOUND,
                                    "Product not found"));

            if (!Objects.equals(
                    product.getPharmacyId(),
                    request.pharmacyId())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "All products must belong to the same pharmacy");
            }

            if (!Boolean.FALSE.equals(
                    product.getRequiresPrescription())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Prescription verification is required");
            }

            if (!productService.isProductPurchasable(product)) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Product unavailable: "
                                + product.getProductName());
            }

            if (product.getStockQuantity() < quantity) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Insufficient stock: "
                                + product.getProductName());
            }

            BigDecimal subtotal = product.getPrice()
                    .multiply(BigDecimal.valueOf(quantity));

            totalAmount = totalAmount.add(subtotal);

            OrderItem orderItem = new OrderItem();

            orderItem.setProductId(productId);
            orderItem.setQuantity(quantity);
            orderItem.setUnitPrice(product.getPrice());
            orderItem.setSubtotal(subtotal);
            orderItem.setPrescriptionId(null);

            orderItems.add(orderItem);

            product.setStockQuantity(
                    product.getStockQuantity() - quantity);

            productRepository.save(product);
        }

        PharmacyOrder order = new PharmacyOrder();

        order.setUserId(userId);
        order.setAnimalId(request.animalId());
        order.setPharmacyId(request.pharmacyId());
        order.setDeliveryAddress(
                request.deliveryAddress().trim());

        order.setTotalAmount(totalAmount);
        order.setOrderStatus("PLACED");
        order.setPaymentStatus("PENDING");

        PharmacyOrder savedOrder = orderRepository.save(order);

        for (OrderItem item : orderItems) {
            item.setOrderId(savedOrder.getOrderId());
        }

        orderItemRepository.saveAll(orderItems);

        return savedOrder;
    }
}