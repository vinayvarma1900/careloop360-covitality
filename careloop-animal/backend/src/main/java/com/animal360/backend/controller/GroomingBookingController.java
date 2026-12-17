package com.animal360.backend.controller;

import com.animal360.backend.dto.GroomingBookingRequest;
import com.animal360.backend.entity.GroomingBooking;
import com.animal360.backend.service.GroomingBookingService;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/grooming-bookings")
public class GroomingBookingController {

    private final GroomingBookingService bookingService;

    public GroomingBookingController(
            GroomingBookingService bookingService) {

        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('OWNER')")
    public GroomingBooking createBooking(
            @RequestBody GroomingBookingRequest request) {

        return bookingService.createBooking(request);
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('OWNER')")
    public List<GroomingBooking> getMyBookings() {

        return bookingService.getMyBookings();
    }

    @GetMapping("/{bookingId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public GroomingBooking getBookingById(
            @PathVariable Long bookingId) {

        return bookingService.getBookingById(bookingId);
    }

    @PutMapping("/{bookingId}/cancel")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public GroomingBooking cancelBooking(
            @PathVariable Long bookingId) {

        return bookingService.cancelBooking(bookingId);
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<GroomingBooking> getAllBookings() {

        return bookingService.getAllBookings();
    }
}