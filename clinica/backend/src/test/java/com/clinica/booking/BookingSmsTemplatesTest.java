package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;

import com.clinica.booking.service.BookingEmailTemplates.Type;
import com.clinica.booking.service.BookingSmsTemplates;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class BookingSmsTemplatesTest {
    @Test
    void rendersRequestedMessagesWithExpectedUnicodeLengths() {
        var date = Instant.parse("2026-11-11T18:00:00Z");
        String confirmation = BookingSmsTemplates.render(Type.CONFIRMATION, date);
        String reminder = BookingSmsTemplates.render(Type.REMINDER, date);
        String change = BookingSmsTemplates.render(Type.CHANGE, date);
        String cancellation = BookingSmsTemplates.render(Type.CANCELLATION, date);
        assertEquals("Centro Clínico Juliana Gonçalves: A sua marcação está confirmada para 11 de nov de 2026 às 18h00. Obrigado pela preferência!", confirmation);
        assertEquals("Centro Clínico Juliana Gonçalves: Relembramos a sua marcação amanhã, 11 de nov de 2026, às 18h00. Se não puder comparecer, contacte-nos.", reminder);
        assertEquals("Centro Clínico Juliana Gonçalves: A sua marcação foi alterada para 11 de nov de 2026 às 18h00. Para esclarecimentos, contacte-nos.", change);
        assertEquals("Centro Clínico Juliana Gonçalves: A sua marcação de 11 de nov de 2026 às 18h00 foi cancelada. Para uma nova marcação, contacte-nos.", cancellation);
        assertEquals(124, confirmation.length());
        assertEquals(136, reminder.length());
        assertEquals(130, change.length());
        assertEquals(131, cancellation.length());
    }

    @Test
    void usesPortugueseMonthsAndLisbonLocalTime() {
        String[] months = {"jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"};
        for (int month = 1; month <= months.length; month++) {
            var instant = LocalDate.of(2026, month, 1).atTime(9, 5)
                    .atZone(ZoneId.of("Europe/Lisbon")).toInstant();
            assertTrue(BookingSmsTemplates.render(Type.REMINDER, instant)
                    .contains("1 de " + months[month - 1] + " de 2026, às 09h05"));
        }
        assertTrue(BookingSmsTemplates.render(Type.CONFIRMATION, Instant.parse("2026-07-01T23:30:00Z"))
                .contains("2 de jul de 2026 às 00h30"));
    }
}
