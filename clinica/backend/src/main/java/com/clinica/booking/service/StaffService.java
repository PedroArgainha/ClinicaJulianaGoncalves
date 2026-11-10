package com.clinica.booking.service;

import com.clinica.booking.domain.Availability;
import com.clinica.booking.domain.Role;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.repo.AvailabilityRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.web.ApiException;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffService {

    private final StaffRepository staff;
    private final AvailabilityRepository availability;
    private final PasswordEncoder encoder;

    public StaffService(StaffRepository staff, AvailabilityRepository availability, PasswordEncoder encoder) {
        this.staff = staff;
        this.availability = availability;
        this.encoder = encoder;
    }

    /** Cria a colaboradora com um horário-base de segunda a sexta (9h–13h e 14h–18h), editável por ela. */
    @Transactional
    public Staff create(String name, String email, String password, Role role) {
        if (staff.existsByEmailIgnoreCase(email.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "Já existe uma colaboradora com este email.");
        }
        Staff s = new Staff();
        s.setName(name.trim());
        s.setEmail(email.trim());
        s.setPasswordHash(encoder.encode(password));
        s.setRole(role);
        s = staff.save(s);

        List<Availability> defaults = new ArrayList<>();
        for (int day = 1; day <= 5; day++) {
            defaults.add(new Availability(s, day, LocalTime.of(9, 0), LocalTime.of(13, 0)));
            defaults.add(new Availability(s, day, LocalTime.of(14, 0), LocalTime.of(18, 0)));
        }
        availability.saveAll(defaults);
        return s;
    }

    @Transactional
    public void replaceAvailability(Long staffId, List<Availability> windows) {
        availability.deleteAllForStaff(staffId);
        availability.saveAll(windows);
    }
}
