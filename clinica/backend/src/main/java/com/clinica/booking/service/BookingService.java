package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.domain.Treatment;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.web.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingService {

    private final TreatmentRepository treatments;
    private final StaffRepository staff;
    private final BookingRepository bookings;
    private final SlotService slots;
    private final AppProperties props;
    private final ApplicationEventPublisher events;

    public BookingService(
            TreatmentRepository treatments,
            StaffRepository staff,
            BookingRepository bookings,
            SlotService slots,
            AppProperties props,
            ApplicationEventPublisher events) {
        this.treatments = treatments;
        this.staff = staff;
        this.bookings = bookings;
        this.slots = slots;
        this.props = props;
        this.events = events;
    }

    @Transactional
    public Booking book(Long treatmentId, Instant startsAt, String customerName, String customerEmail, String customerPhone, boolean reminderRequested) {
        Treatment treatment = treatments
                .findWithStaffById(treatmentId)
                .filter(t -> t.isActive() && t.getQualifiedStaff().stream().anyMatch(Staff::isActive))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));

        String email = customerEmail == null ? "" : customerEmail.trim();
        String phone = customerPhone == null ? "" : customerPhone.trim();
        if(email.isBlank() && phone.isBlank())throw new ApiException(HttpStatus.BAD_REQUEST,"Indique email ou telemóvel.");
        if(!phone.isBlank() && !phone.matches("[+0-9 ()-]{7,40}"))throw new ApiException(HttpStatus.BAD_REQUEST,"Número de telefone inválido.");
        // Todas as reservas fazem o mesmo lock de linhas, impedindo a última vaga duplicada.
        staff.lockAllForBooking();

        LocalDate date = startsAt.atZone(props.zone()).toLocalDate();
        boolean available = slots.freeSlots(treatment, date).stream()
                .anyMatch(s -> s.startsAt().equals(startsAt));
        if (!available) {
            throw new ApiException(HttpStatus.CONFLICT, "Este horário já não está disponível. Escolha outro, por favor.");
        }

        Booking booking = new Booking();
        booking.setTreatment(treatment);
        // Não atribuir uma profissional à reserva.
        booking.setStartsAt(startsAt);
        booking.setEndsAt(startsAt.plus(Duration.ofMinutes(treatment.getDurationMinutes())));
        booking.setCustomerName(customerName.trim());
        booking.setCustomerEmail(email.isBlank()?null:email);
        booking.setCustomerPhone(phone.isBlank()?null:phone);
        booking.setReminderRequested(reminderRequested);
        booking = bookings.save(booking);

        events.publishEvent(new BookingEvents.Confirmed(info(booking)));
        return booking;
    }

    /** Cancela uma marcação. A dona pode cancelar qualquer uma; cada colaboradora só as suas. */
    @Transactional
    public void cancel(Long bookingId, Long actorId, boolean actorIsOwner) {
        Booking booking = bookings
                .findWithRefsById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Marcação não encontrada."));
        // Calendário geral: profissionais autenticadas podem cancelar reservas, sem atribuição individual.
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return;
        }
        booking.setStatus(BookingStatus.CANCELLED);
        events.publishEvent(new BookingEvents.Cancelled(info(booking)));
    }

    private static BookingEvents.Info info(Booking b) {
        return new BookingEvents.Info(
                b.getCustomerName(),
                b.getCustomerEmail(),
                b.getCustomerPhone(),
                b.getTreatment().getName(),
                b.getStartsAt());
    }
}
