package com.clinica.booking.config;

import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("app")
public record AppProperties(
        @DefaultValue("Europe/Lisbon") String timezone,
        @DefaultValue("") String jwtSecret,
        @DefaultValue("no-reply@clinica.local") String mailFrom,
        @DefaultValue("") String contactEmail,
        @DefaultValue("Clínica") String clinicName,
        @DefaultValue("false") boolean seedDemo,
        @DefaultValue("") String ownerEmail,
        @DefaultValue("") String ownerPassword,
        @DefaultValue("Administração") String ownerName,
        @DefaultValue("2") int minNoticeHours,
        @DefaultValue("30") int slotStepMinutes,
        @DefaultValue("") String notificationEmail) {

    public ZoneId zone() {
        return ZoneId.of(timezone);
    }

    @Override public String toString() {
        return "AppProperties[redacted]";
    }
}
