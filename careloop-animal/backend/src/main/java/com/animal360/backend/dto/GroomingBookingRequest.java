package com.animal360.backend.dto;

import java.time.LocalDate;
import java.time.LocalTime;

public record GroomingBookingRequest(

        Long animalId,

        Long serviceId,

        LocalDate bookingDate,

        LocalTime bookingTime,

        String notes

) {
}