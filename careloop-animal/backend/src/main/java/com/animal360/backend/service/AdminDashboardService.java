package com.animal360.backend.service;

import com.animal360.backend.dto.AdminDashboardResponse;
import com.animal360.backend.repository.*;
import org.springframework.stereotype.Service;

@Service
public class AdminDashboardService {

    private final UserRepository userRepository;
    private final AnimalRepository animalRepository;
    private final AppointmentRepository appointmentRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final VaccinationRepository vaccinationRepository;
    private final ClinicRepository clinicRepository;
    private final VeterinarianRepository veterinarianRepository;
    private final RescueReportRepository rescueReportRepository;
    private final AdoptionListingRepository adoptionListingRepository;
    private final AdoptionApplicationRepository adoptionApplicationRepository;
    private final LostFoundReportRepository lostFoundReportRepository;
    private final PharmacyProviderRepository pharmacyProviderRepository;
    private final PharmacyProductRepository pharmacyProductRepository;
    private final PharmacyOrderRepository pharmacyOrderRepository;

    public AdminDashboardService(
            UserRepository userRepository,
            AnimalRepository animalRepository,
            AppointmentRepository appointmentRepository,
            MedicalRecordRepository medicalRecordRepository,
            VaccinationRepository vaccinationRepository,
            ClinicRepository clinicRepository,
            VeterinarianRepository veterinarianRepository,
            RescueReportRepository rescueReportRepository,
            AdoptionListingRepository adoptionListingRepository,
            AdoptionApplicationRepository adoptionApplicationRepository,
            LostFoundReportRepository lostFoundReportRepository,
            PharmacyProviderRepository pharmacyProviderRepository,
            PharmacyProductRepository pharmacyProductRepository,
            PharmacyOrderRepository pharmacyOrderRepository) {

        this.userRepository = userRepository;
        this.animalRepository = animalRepository;
        this.appointmentRepository = appointmentRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.vaccinationRepository = vaccinationRepository;
        this.clinicRepository = clinicRepository;
        this.veterinarianRepository = veterinarianRepository;
        this.rescueReportRepository = rescueReportRepository;
        this.adoptionListingRepository = adoptionListingRepository;
        this.adoptionApplicationRepository = adoptionApplicationRepository;
        this.lostFoundReportRepository = lostFoundReportRepository;
        this.pharmacyProviderRepository = pharmacyProviderRepository;
        this.pharmacyProductRepository = pharmacyProductRepository;
        this.pharmacyOrderRepository = pharmacyOrderRepository;
    }

    public AdminDashboardResponse getDashboardStatistics() {

        return new AdminDashboardResponse(
                userRepository.count(),
                animalRepository.count(),
                appointmentRepository.count(),
                medicalRecordRepository.count(),
                vaccinationRepository.count(),
                clinicRepository.count(),
                veterinarianRepository.count(),
                rescueReportRepository.count(),
                adoptionListingRepository.count(),
                adoptionApplicationRepository.count(),
                lostFoundReportRepository.count(),
                pharmacyProviderRepository.count(),
                pharmacyProductRepository.count(),
                pharmacyOrderRepository.count()
        );
    }
}