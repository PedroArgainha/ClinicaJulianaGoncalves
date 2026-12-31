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
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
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
    private final BookingPricingService pricing;
    private final Clock clock;

    public BookingService(
            TreatmentRepository treatments,
            StaffRepository staff,
            BookingRepository bookings,
            SlotService slots,
            AppProperties props,
            ApplicationEventPublisher events, BookingPricingService pricing, Clock clock) {
        this.treatments = treatments;
        this.staff = staff;
        this.bookings = bookings;
        this.slots = slots;
        this.props = props;
        this.events = events;
        this.pricing = pricing;
        this.clock = clock;
    }

    @Transactional
    public Booking book(Long treatmentId, Instant startsAt, String customerName, String customerEmail, String customerPhone, boolean reminderRequested) {
        return book(treatmentId, startsAt, customerName, customerEmail, customerPhone, reminderRequested, null, null);
    }

    @Transactional
    public Booking book(Long treatmentId, Instant startsAt, String customerName, String customerEmail, String customerPhone,
            boolean reminderRequested, Long campaignOfferId, Integer expectedPriceCents) {
        return book(treatmentId,startsAt,customerName,customerEmail,customerPhone,reminderRequested,campaignOfferId,expectedPriceCents,null);
    }

    @Transactional
    public Booking book(Long treatmentId, Instant startsAt, String customerName, String customerEmail, String customerPhone,
            boolean reminderRequested, Long campaignOfferId, Integer expectedPriceCents, String notes) {
        return book(treatmentId,startsAt,customerName,customerEmail,customerPhone,reminderRequested,campaignOfferId,expectedPriceCents,notes,false);
    }

    /** {@code team}: marcação feita no backoffice, que pode ocupar a pausa de almoço. */
    @Transactional
    public Booking book(Long treatmentId, Instant startsAt, String customerName, String customerEmail, String customerPhone,
            boolean reminderRequested, Long campaignOfferId, Integer expectedPriceCents, String notes, boolean team) {
        if(notes!=null && notes.length()>2000)throw new ApiException(HttpStatus.BAD_REQUEST,"As notas podem ter até 2000 caracteres.");
        String email = customerEmail == null ? "" : customerEmail.trim();
        String phone = customerPhone == null ? "" : customerPhone.trim();
        if(email.isBlank() && phone.isBlank())throw new ApiException(HttpStatus.BAD_REQUEST,"Indique email ou telemóvel.");
        validatePhone(phone);

        // Ler habilitações e estado das contas apenas depois de obter o lock comum.
        staff.lockAllForBooking();
        Treatment treatment = treatments
                .findWithStaffById(treatmentId)
                .filter(t -> t.isOnlineBookable())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));

        LocalDate date = startsAt.atZone(props.zone()).toLocalDate();
        var quote=pricing.quote(treatment,campaignOfferId,date);
        if(expectedPriceCents!=null && expectedPriceCents!=quote.priceCents()) {
            throw new ApiException(HttpStatus.CONFLICT,"O preço foi atualizado. Confirme o novo valor antes de reservar.");
        }
        boolean available = (team ? slots.teamSlots(treatment, date, null) : slots.freeSlots(treatment, date)).stream()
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
        booking.scheduleReminder(clock.instant());
        booking.setNotes(notes==null||notes.isBlank()?null:notes.trim());
        quote.recordOn(booking);
        booking = bookings.save(booking);

        events.publishEvent(new BookingEvents.Confirmed(booking.getId(), info(booking)));
        return booking;
    }

    /** Edita uma reserva existente mantendo o mesmo ID e validando conflitos. */
    @Transactional
    public Booking edit(Long bookingId, Long treatmentId, Instant startsAt, String customerName,
            String customerEmail, String customerPhone) {
        if (startsAt == null || treatmentId == null || customerName == null || customerName.isBlank()
                || customerName.trim().length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indique serviço, data e nome válidos.");
        }
        String email = customerEmail == null ? "" : customerEmail.trim();
        String phone = customerPhone == null ? "" : customerPhone.trim();
        if (email.isBlank() && phone.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indique email ou telemóvel.");
        }
        if (!email.isBlank() && (email.length() > 200 || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Email inválido.");
        }
        validatePhone(phone);
        // O mesmo lock utilizado pela criação de reservas impede edições concorrentes.
        staff.lockAllForBooking();
        Booking booking = bookings.findWithRefsById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Marcação não encontrada."));
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.CONFLICT, "Não é possível editar uma reserva cancelada.");
        }
        if(!Objects.equals(booking.getCustomerName(),customerName.trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,"O nome do cliente não pode ser alterado numa reserva existente.");
        }
        Treatment treatment = treatments.findWithStaffById(treatmentId)
                .filter(t -> t.isOnlineBookable())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço indisponível."));
        boolean changedTreatment=!Objects.equals(booking.getTreatment().getId(),treatmentId);
        if(!changedTreatment && booking.getCampaignOfferId()!=null) {
            LocalDate newDate=startsAt.atZone(props.zone()).toLocalDate();
            if(newDate.isBefore(booking.getPromotionStartsOn()) || newDate.isAfter(booking.getPromotionEndsOn()))
                throw new ApiException(HttpStatus.CONFLICT,"Esta reserva promocional só pode ser marcada dentro do período acordado da campanha.");
        }
        boolean changedSchedule = !Objects.equals(booking.getStartsAt(), startsAt)
                || !Objects.equals(booking.getTreatment().getId(), treatmentId);
        String newEmail = email.isBlank() ? null : email;
        String newPhone = phone.isBlank() ? null : phone;
        boolean changedContact = !Objects.equals(booking.getCustomerEmail(), newEmail)
                || !Objects.equals(booking.getCustomerPhone(), newPhone);
        if (changedSchedule) {
            LocalDate date = startsAt.atZone(props.zone()).toLocalDate();
            boolean available = slots.teamSlots(treatment, date, bookingId).stream()
                    .anyMatch(s -> s.startsAt().equals(startsAt));
            if (!available) {
                throw new ApiException(HttpStatus.CONFLICT, "O horário selecionado não está disponível.");
            }
        }
        if(changedTreatment) pricing.quote(treatment,null,null).recordOn(booking);
        boolean movedStart = !Objects.equals(booking.getStartsAt(), startsAt);
        booking.setTreatment(treatment);
        booking.setStartsAt(startsAt);
        booking.setEndsAt(startsAt.plus(Duration.ofMinutes(treatment.getDurationMinutes())));
        // Só uma nova hora volta a agendar o lembrete; mudar o contacto não repete um que já saiu.
        if (movedStart) booking.scheduleReminder(clock.instant());
        booking.setCustomerEmail(newEmail);
        booking.setCustomerPhone(newPhone);
        if (changedSchedule || changedContact) {
            events.publishEvent(new BookingEvents.Changed(info(booking)));
        }
        return booking;
    }

    /** Cancela uma marcação. A dona pode cancelar qualquer uma; cada colaboradora só as suas. */
    @Transactional
    public void cancel(Long bookingId, Long actorId, boolean actorIsOwner) {
        staff.lockAllForBooking();
        Booking booking = bookings
                .findWithRefsById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Marcação não encontrada."));
        // Calendário geral: profissionais autenticadas podem cancelar reservas, sem atribuição individual.
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return;
        }
        booking.setStatus(BookingStatus.CANCELLED);
        booking.clearReminder();
        events.publishEvent(new BookingEvents.Cancelled(info(booking)));
    }

    private static void validatePhone(String phone) {
        if (phone.isBlank()) return;

        String compact = phone.replaceAll("[ ()-]", "");
        if (compact.startsWith("00")) compact = "+" + compact.substring(2);
        boolean validNumber = compact.startsWith("+")
                ? compact.matches("\\+[1-9][0-9]{5,14}")
                : compact.matches("[0-9]{7,15}");
        if (phone.length() > 40 || !phone.matches("\\+?[0-9 ()-]+") || !validNumber) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Número de telefone inválido.");
        }
    }

    static BookingEvents.Info info(Booking b) {
        return new BookingEvents.Info(
                b.getCustomerEmail(),
                b.getCustomerPhone(),
                b.getCustomerName(),
                b.getStartsAt());
    }
}
