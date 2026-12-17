package com.animal360.backend.service;

import com.animal360.backend.dto.GroomingBookingRequest;
import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.GroomingBooking;
import com.animal360.backend.entity.GroomingProvider;
import com.animal360.backend.entity.GroomingService;
import com.animal360.backend.entity.User;
import com.animal360.backend.repository.AnimalRepository;
import com.animal360.backend.repository.GroomingBookingRepository;
import com.animal360.backend.repository.GroomingProviderRepository;
import com.animal360.backend.repository.GroomingServiceRepository;
import com.animal360.backend.repository.GroomingServiceSpeciesRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class GroomingBookingService {

    private final GroomingBookingRepository bookingRepository;
    private final GroomingProviderRepository providerRepository;
    private final GroomingServiceRepository serviceRepository;
    private final GroomingServiceSpeciesRepository speciesRepository;
    private final AnimalRepository animalRepository;
    private final CurrentUserService currentUserService;

    private static final List<String> ACTIVE_STATUSES =
            List.of("PENDING", "CONFIRMED");

    public GroomingBookingService(
            GroomingBookingRepository bookingRepository,
            GroomingProviderRepository providerRepository,
            GroomingServiceRepository serviceRepository,
            GroomingServiceSpeciesRepository speciesRepository,
            AnimalRepository animalRepository,
            CurrentUserService currentUserService) {

        this.bookingRepository = bookingRepository;
        this.providerRepository = providerRepository;
        this.serviceRepository = serviceRepository;
        this.speciesRepository = speciesRepository;
        this.animalRepository = animalRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional
    public GroomingBooking createBooking(
            GroomingBookingRequest request) {

        User user = currentUserService.getCurrentUser();

        if (request == null
                || request.animalId() == null
                || request.serviceId() == null
                || request.bookingDate() == null
                || request.bookingTime() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "All required booking fields must be provided");
        }

        Animal animal = animalRepository
                .findById(request.animalId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Animal not found"));

        if (!Objects.equals(
                animal.getOwnerId(), user.getUserId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not own this animal");
        }

        GroomingService service = serviceRepository
                .findById(request.serviceId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grooming service not found"));

        GroomingProvider provider = providerRepository
                .findByProviderId(service.getProviderId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grooming provider not found"));

        if (!"VERIFIED".equals(
                provider.getVerificationStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Grooming provider is not verified");
        }

        if (!Boolean.TRUE.equals(service.getIsAvailable())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Grooming service is unavailable");
        }

        if (!speciesRepository.existsByServiceIdAndSpeciesId(
                service.getServiceId(),
                animal.getSpeciesId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This service is not compatible with your animal");
        }

        LocalDateTime start = LocalDateTime.of(
                request.bookingDate(),
                request.bookingTime());

        LocalDateTime end = start.plusMinutes(
                service.getDurationMinutes());

        if (!start.isAfter(LocalDateTime.now())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking must be scheduled in the future");
        }

        if (!start.toLocalDate().equals(end.toLocalDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Booking cannot extend into the next day");
        }

        List<GroomingBooking> providerBookings =
                bookingRepository
                        .findByProviderIdAndBookingDateAndStatusIn(
                                provider.getProviderId(),
                                request.bookingDate(),
                                ACTIVE_STATUSES);

        checkOverlap(providerBookings, start, end);

        List<GroomingBooking> animalBookings =
                bookingRepository
                        .findByAnimalIdAndBookingDateAndStatusIn(
                                animal.getAnimalId(),
                                request.bookingDate(),
                                ACTIVE_STATUSES);

        checkOverlap(animalBookings, start, end);

        GroomingBooking booking = new GroomingBooking();

        booking.setAnimalId(animal.getAnimalId());
        booking.setProviderId(provider.getProviderId());
        booking.setServiceId(service.getServiceId());
        booking.setBookingDate(request.bookingDate());
        booking.setBookingTime(request.bookingTime());
        booking.setPrice(service.getPrice());
        booking.setStatus("PENDING");
        booking.setNotes(request.notes());

        return bookingRepository.save(booking);
    }

    private void checkOverlap(
            List<GroomingBooking> bookings,
            LocalDateTime requestedStart,
            LocalDateTime requestedEnd) {

        for (GroomingBooking existing : bookings) {

            GroomingService existingService =
                    serviceRepository
                            .findById(existing.getServiceId())
                            .orElseThrow(() ->
                                    new ResponseStatusException(
                                            HttpStatus.CONFLICT,
                                            "Existing booking service unavailable"));

            LocalDateTime existingStart =
                    LocalDateTime.of(
                            existing.getBookingDate(),
                            existing.getBookingTime());

            LocalDateTime existingEnd =
                    existingStart.plusMinutes(
                            existingService.getDurationMinutes());

            if (requestedStart.isBefore(existingEnd)
                    && requestedEnd.isAfter(existingStart)) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Selected grooming time is unavailable");
            }
        }
    }

    public List<GroomingBooking> getMyBookings() {

        User user = currentUserService.getCurrentUser();

        List<Long> animalIds = animalRepository
                .findByOwnerId(user.getUserId())
                .stream()
                .map(animal -> animal.getAnimalId())
                .toList();

        if (animalIds.isEmpty()) {
            return List.of();
        }

        return bookingRepository
                .findByAnimalIdInOrderByBookingDateDescBookingTimeDesc(
                        animalIds);
    }

    public GroomingBooking getBookingById(Long bookingId) {

        User user = currentUserService.getCurrentUser();

        GroomingBooking booking = bookingRepository
                .findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Grooming booking not found"));

        Animal animal = animalRepository
                .findById(booking.getAnimalId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Animal not found"));

        if (!"ADMIN".equals(user.getRole())
                && !Objects.equals(
                        animal.getOwnerId(), user.getUserId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Access denied");
        }

        return booking;
    }

    @Transactional
    public GroomingBooking cancelBooking(Long bookingId) {

        GroomingBooking booking = getBookingById(bookingId);

        if (!ACTIVE_STATUSES.contains(booking.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This booking cannot be cancelled");
        }

        booking.setStatus("CANCELLED");

        return bookingRepository.save(booking);
    }

    public List<GroomingBooking> getAllBookings() {

        return bookingRepository.findAll();
    }
}