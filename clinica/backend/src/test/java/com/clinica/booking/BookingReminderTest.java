package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.clinica.booking.domain.Booking;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.*;
import java.sql.DriverManager;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:reminders;MODE=PostgreSQL;DB_CLOSE_DELAY=-1")
@ActiveProfiles("test")
class BookingReminderTest {
    @Autowired BookingService service;
    @Autowired BookingReminders reminders;
    @Autowired BookingRepository bookings;
    @Autowired TreatmentRepository treatments;
    @Autowired SlotService slots;
    @MockitoBean Clock clock;
    @MockitoBean MailService mail;
    private LocalDate monday;
    private Long treatmentId;

    @BeforeEach
    void prepare() {
        bookings.deleteAll();
        when(clock.getZone()).thenReturn(ZoneOffset.UTC);
        at(Instant.now());
        monday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY)).plusWeeks(1);
        treatmentId = treatments.findAll().stream().filter(t -> t.getName().equals("Cavitação")).findFirst().orElseThrow().getId();
    }

    private void at(Instant instant) { when(clock.instant()).thenReturn(instant); }

    private Instant slot(LocalDate date) {
        return slots.freeSlots(treatments.findWithStaffById(treatmentId).orElseThrow(), date).get(0).startsAt();
    }

    private Booking book(boolean reminder) {
        return service.book(treatmentId, slot(monday), "Ana", "ana@example.test", null, reminder);
    }

    private void verifyReminders(int count) { verify(mail, times(count)).onReminder(any()); }

    @Test
    void sendsOnceExactly24HoursBefore() {
        var booking = book(true);
        Instant due = booking.getStartsAt().minus(Duration.ofHours(24));
        at(due.minusSeconds(1));
        reminders.sendDue();
        verifyReminders(0);
        at(due);
        reminders.sendDue();
        reminders.sendDue();
        verifyReminders(1);
        verify(mail).onReminder(argThat(e -> e.info().customerEmail().equals("ana@example.test")
                && e.info().startsAt().equals(booking.getStartsAt())));
        // Mudar só o contacto não repete o lembrete.
        service.edit(booking.getId(), treatmentId, booking.getStartsAt(), "Ana", "outra@example.test", null);
        reminders.sendDue();
        verifyReminders(1);
    }

    @Test
    void skipsWithoutRequestWhenCancelledAndWhenBookedWithin24Hours() {
        var unrequested = book(false);
        assertNull(unrequested.getReminderDueAt());
        service.cancel(unrequested.getId(), null, true);
        var cancelled = book(true);
        service.cancel(cancelled.getId(), null, true);
        at(cancelled.getStartsAt().minus(Duration.ofHours(23)));
        var late = book(true);
        assertNull(late.getReminderDueAt());
        reminders.sendDue();
        verifyReminders(0);
    }

    @Test
    void reschedulingMovesTheReminder() {
        var booking = book(true);
        Instant original = booking.getStartsAt(), moved = slot(monday.plusDays(1));
        service.edit(booking.getId(), treatmentId, moved, "Ana", "ana@example.test", null);
        at(original.minus(Duration.ofHours(24)));
        reminders.sendDue();
        verifyReminders(0);
        at(moved.minus(Duration.ofHours(24)));
        reminders.sendDue();
        verifyReminders(1);
    }

    @Test
    void afterDowntimeSendsOnlyIfTheAppointmentHasNotStarted() {
        var booking = book(true);
        at(booking.getStartsAt().minus(Duration.ofHours(5)));
        reminders.sendDue();
        verifyReminders(1);
        clearInvocations(mail);
        at(Instant.now());
        service.edit(booking.getId(), treatmentId, slot(monday.plusDays(1)), "Ana", "ana@example.test", null);
        at(slot(monday.plusDays(3)));
        reminders.sendDue();
        verifyReminders(0);
        assertNull(bookings.findById(booking.getId()).orElseThrow().getReminderDueAt());
    }

    @Test
    void migrationSchedulesOnlyFutureConfirmedRequests() throws Exception {
        String url = "jdbc:h2:mem:reminder_" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url, "sa", "").target("18").load().migrate();
        try (var c = DriverManager.getConnection(url, "sa", ""); var sql = c.createStatement()) {
            sql.execute("INSERT INTO staff(id,name,email,password_hash,role,active) VALUES(900,'Teste','reminder@example.test','unused','STAFF',true)");
            sql.execute("INSERT INTO treatments(id,staff_id,name,duration_minutes,price_cents) VALUES(900,900,'Teste',30,1000)");
            var rows = List.of("1,'CONFIRMED',true,72", "2,'CONFIRMED',false,72", "3,'CANCELLED',true,72", "4,'CONFIRMED',true,5", "5,'CONFIRMED',true,-72");
            for (var row : rows) {
                var v = row.split(",");
                sql.execute("INSERT INTO bookings(id,treatment_id,starts_at,ends_at,customer_name,status,reminder_requested,created_at) VALUES("
                        + v[0] + ",900,DATEADD('HOUR'," + v[3] + ",CURRENT_TIMESTAMP),DATEADD('HOUR'," + v[3] + ",CURRENT_TIMESTAMP),'Ana'," + v[1] + "," + v[2] + ",CURRENT_TIMESTAMP)");
            }
        }
        Flyway.configure().dataSource(url, "sa", "").load().migrate();
        try (var c = DriverManager.getConnection(url, "sa", ""); var sql = c.createStatement();
                var r = sql.executeQuery("SELECT id, reminder_due_at = starts_at - INTERVAL '24' HOUR FROM bookings WHERE reminder_due_at IS NOT NULL")) {
            assertTrue(r.next());
            assertEquals(1, r.getInt(1));
            assertTrue(r.getBoolean(2));
            assertFalse(r.next());
        }
    }
}
