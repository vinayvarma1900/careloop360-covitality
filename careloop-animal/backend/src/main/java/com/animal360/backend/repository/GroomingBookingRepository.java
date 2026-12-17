package com.animal360.backend.repository;

import com.animal360.backend.entity.GroomingBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface GroomingBookingRepository
        extends JpaRepository<GroomingBooking, Long> {

    List<GroomingBooking> findByAnimalId(
            Long animalId);

    List<GroomingBooking> findByAnimalIdInOrderByBookingDateDescBookingTimeDesc(
            List<Long> animalIds);

    List<GroomingBooking> findByProviderId(
            Long providerId);

    List<GroomingBooking> findByStatus(
            String status);

    List<GroomingBooking> findByProviderIdAndBookingDateAndStatusIn(
            Long providerId,
            LocalDate bookingDate,
            List<String> statuses);

    List<GroomingBooking> findByAnimalIdAndBookingDateAndStatusIn(
            Long animalId,
            LocalDate bookingDate,
            List<String> statuses);
}