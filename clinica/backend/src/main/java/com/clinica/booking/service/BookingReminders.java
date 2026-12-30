package com.clinica.booking.service;

import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.StaffRepository;
import java.time.Clock;
import java.time.Instant;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Envia os lembretes pedidos, 24 horas antes de cada marcação. */
@Service
public class BookingReminders {
    private final BookingRepository bookings;
    private final StaffRepository staff;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public BookingReminders(BookingRepository bookings, StaffRepository staff, ApplicationEventPublisher events, Clock clock) {
        this.bookings = bookings;
        this.staff = staff;
        this.events = events;
        this.clock = clock;
    }

    /**
     * O lembrete é dado como tratado na mesma transação em que o evento é publicado e só sai depois do commit:
     * um reinício nunca o repete. Se o servidor esteve parado, sai mais tarde, desde que a marcação ainda não tenha começado.
     */
    @Scheduled(initialDelayString = "${app.reminders.initial-delay-ms:30000}", fixedDelayString = "${app.reminders.poll-ms:60000}")
    @Transactional
    public void sendDue() {
        Instant now = clock.instant();
        if (!bookings.existsByReminderDueAtLessThanEqual(now)) return;
        // O mesmo lock das reservas: uma alteração ou cancelamento em curso termina antes de o lembrete ser decidido.
        staff.lockAllForBooking();
        for (var booking : bookings.findByReminderDueAtLessThanEqualOrderByStartsAtAsc(now)) {
            booking.clearReminder();
            if (booking.getStatus() == BookingStatus.CONFIRMED && booking.getStartsAt().isAfter(now)) {
                events.publishEvent(new BookingEvents.Reminder(BookingService.info(booking)));
            }
        }
    }
}
