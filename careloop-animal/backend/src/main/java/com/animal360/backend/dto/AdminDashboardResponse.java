package com.animal360.backend.dto;

public record AdminDashboardResponse(

        long totalUsers,
        long totalAnimals,
        long totalAppointments,
        long totalMedicalRecords,
        long totalVaccinations,
        long totalClinics,
        long totalVeterinarians,
        long totalRescueReports,
        long totalAdoptionListings,
        long totalAdoptionApplications,
        long totalLostFoundReports,
        long totalPharmacies,
        long totalPharmacyProducts,
        long totalPharmacyOrders

) {
}