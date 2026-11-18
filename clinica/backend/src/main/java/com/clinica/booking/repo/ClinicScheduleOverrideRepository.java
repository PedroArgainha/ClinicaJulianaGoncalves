package com.clinica.booking.repo;

import com.clinica.booking.domain.ClinicScheduleOverride;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClinicScheduleOverrideRepository extends JpaRepository<ClinicScheduleOverride, LocalDate> {
    List<ClinicScheduleOverride> findByDateBetweenOrderByDateAsc(LocalDate from, LocalDate to);
}