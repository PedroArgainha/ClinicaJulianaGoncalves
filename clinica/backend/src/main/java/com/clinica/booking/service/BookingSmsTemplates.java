package com.clinica.booking.service;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.temporal.ChronoField;
import java.util.Locale;
import java.util.Map;

public final class BookingSmsTemplates {
    private static final String CLINIC = "Centro Clínico Juliana Gonçalves: ";
    private static final DateTimeFormatter DATE = new DateTimeFormatterBuilder()
            .appendValue(ChronoField.DAY_OF_MONTH)
            .appendLiteral(" de ")
            .appendText(ChronoField.MONTH_OF_YEAR, Map.ofEntries(
                    Map.entry(1L, "jan"), Map.entry(2L, "fev"), Map.entry(3L, "mar"),
                    Map.entry(4L, "abr"), Map.entry(5L, "mai"), Map.entry(6L, "jun"),
                    Map.entry(7L, "jul"), Map.entry(8L, "ago"), Map.entry(9L, "set"),
                    Map.entry(10L, "out"), Map.entry(11L, "nov"), Map.entry(12L, "dez")))
            .appendLiteral(" de ")
            .appendPattern("uuuu")
            .toFormatter(Locale.forLanguageTag("pt-PT"));
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH'h'mm", Locale.forLanguageTag("pt-PT"));
    private static final ZoneId LISBON = ZoneId.of("Europe/Lisbon");

    private BookingSmsTemplates() {}

    public static String render(BookingEmailTemplates.Type type, Instant startsAt) {
        var appointment = startsAt.atZone(LISBON);
        String date = DATE.format(appointment);
        String time = TIME.format(appointment);
        return CLINIC + switch (type) {
            case CONFIRMATION -> "A sua marcação está confirmada para %s às %s. Obrigado pela preferência!"
                    .formatted(date, time);
            case REMINDER -> "Relembramos a sua marcação amanhã, %s, às %s. Se não puder comparecer, contacte-nos."
                    .formatted(date, time);
            case CHANGE -> "A sua marcação foi alterada para %s às %s. Para esclarecimentos, contacte-nos."
                    .formatted(date, time);
            case CANCELLATION -> "A sua marcação de %s às %s foi cancelada. Para uma nova marcação, contacte-nos."
                    .formatted(date, time);
        };
    }
}
