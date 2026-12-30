package com.clinica.booking.service;

import java.time.Instant;

/** Eventos publicados depois de gravar; os emails só saem quando a transação fecha com sucesso. */
public final class BookingEvents {

    private BookingEvents() {}

    public record Info(
            String customerEmail,
            String customerPhone,
            String customerName,
            Instant startsAt) {}

    public record Confirmed(Long bookingId, Info info) {}

    public record Changed(Info info) {}

    public record Cancelled(Info info) {}

    public record Reminder(Info info) {}
}
