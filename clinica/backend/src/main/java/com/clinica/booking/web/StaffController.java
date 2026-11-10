package com.clinica.booking.web;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Availability;
import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.repo.AvailabilityRepository;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.service.BookingService;
import com.clinica.booking.service.StaffService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Área da equipa: calendário geral e horário individual. */
@RestController
@RequestMapping("/api/staff/me")
public class StaffController {

    public record Me(Long id, String name, String email, String role) {}

    public record BookingView(
            Long id,
            String treatmentName,
            Instant startsAt,
            Instant endsAt,
            String customerName,
            String customerEmail,
            String customerPhone) {}

    public record Window(
            @Min(value = 1, message = "Dia inválido.") @Max(value = 7, message = "Dia inválido.") int dayOfWeek,
            @NotNull(message = "Indique a hora de início.") String start,
            @NotNull(message = "Indique a hora de fim.") String end) {}

    private final StaffRepository staff;
    private final BookingRepository bookings;
    private final AvailabilityRepository availability;
    private final BookingService bookingService;
    private final StaffService staffService;
    private final AppProperties props;

    public StaffController(
            StaffRepository staff,
            BookingRepository bookings,
            AvailabilityRepository availability,
            BookingService bookingService,
            StaffService staffService,
            AppProperties props) {
        this.staff = staff;
        this.bookings = bookings;
        this.availability = availability;
        this.bookingService = bookingService;
        this.staffService = staffService;
        this.props = props;
    }

    @GetMapping
    public Me me(Authentication auth) {
        Staff s = staff.findById(id(auth)).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sessão inválida."));
        return new Me(s.getId(), s.getName(), s.getEmail(), s.getRole().name());
    }

    @GetMapping("/bookings")
    @Transactional(readOnly = true)
    public List<BookingView> myBookings(Authentication auth) {
        Instant startOfToday = java.time.LocalDate.now(props.zone()).atStartOfDay(props.zone()).toInstant();
        return bookings
                .findGlobalUpcoming(BookingStatus.CONFIRMED, startOfToday)
                .stream()
                .map(StaffController::view)
                .toList();
    }

    @PostMapping("/bookings/{bookingId}/cancel")
    public void cancel(Authentication auth, @PathVariable Long bookingId) {
        boolean owner = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"));
        bookingService.cancel(bookingId, id(auth), owner);
    }

    @GetMapping("/availability")
    public List<Window> getAvailability(Authentication auth) {
        return availability.findByStaffIdOrderByDayOfWeekAscStartTimeAsc(id(auth)).stream()
                .map(a -> new Window(a.getDayOfWeek(), a.getStartTime().toString(), a.getEndTime().toString()))
                .toList();
    }

    @PutMapping("/availability")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void setAvailability(Authentication auth, @RequestBody List<@Valid Window> windows) {
        Staff me = staff.findById(id(auth)).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sessão inválida."));
        List<Availability> entities = new ArrayList<>();
        for (Window w : windows) {
            if (w.dayOfWeek() < 1 || w.dayOfWeek() > 7) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dia da semana inválido.");
            }
            LocalTime start = parse(w.start());
            LocalTime end = parse(w.end());
            if (!start.isBefore(end)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "A hora de fim tem de ser depois da hora de início.");
            }
            entities.add(new Availability(me, w.dayOfWeek(), start, end));
        }
        staffService.replaceAvailability(me.getId(), entities);
    }

    private static LocalTime parse(String value) {
        try {
            return LocalTime.parse(value);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hora inválida: " + value);
        }
    }

    private static BookingView view(Booking b) {
        return new BookingView(
                b.getId(),
                b.getTreatment().getName(),
                b.getStartsAt(),
                b.getEndsAt(),
                b.getCustomerName(),
                b.getCustomerEmail(),
                b.getCustomerPhone());
    }

    private static Long id(Authentication auth) {
        return Long.valueOf(((Jwt) auth.getPrincipal()).getSubject());
    }
}
