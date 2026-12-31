package com.clinica.booking.service;

import com.clinica.booking.web.ApiException;
import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.ClinicScheduleOverrideRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.domain.ClinicScheduleOverride;
import com.clinica.booking.domain.ClinicScheduleOverride.Window;
import com.clinica.booking.config.AppProperties;
import java.time.LocalDate;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClinicScheduleService {

    public record TimeWindow(String start, String end) {}

    public record DailyOverride(LocalDate date, List<TimeWindow> windows) {}
    public record EffectiveDay(LocalDate date, List<TimeWindow> windows, boolean overridden) {}

    private static final LocalTime LUNCH_START = LocalTime.of(13, 0);
    private static final LocalTime LUNCH_END = LocalTime.of(14, 30);

    private final ClinicScheduleOverrideRepository overrides;
    private final BookingRepository bookings;
    private final StaffRepository staff;
    private final AppProperties properties;

    public ClinicScheduleService(
            ClinicScheduleOverrideRepository overrides,
            BookingRepository bookings,
            StaffRepository staff,
            AppProperties properties) {
        this.overrides = overrides;
        this.bookings = bookings;
        this.staff = staff;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public List<DailyOverride> overrides(LocalDate from, LocalDate to) {
        validateRange(from, to, 366);
        return overrides.findByDateBetweenOrderByDateAsc(from, to).stream()
                .map(value -> new DailyOverride(value.getDate(), toWindows(value.getWindows())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EffectiveDay> effectiveDays(LocalDate from, LocalDate to) {
        validateRange(from, to, 370);
        var stored = overrides.findByDateBetweenOrderByDateAsc(from, to).stream()
                .collect(Collectors.toMap(ClinicScheduleOverride::getDate, Function.identity()));
        List<EffectiveDay> result = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            ClinicScheduleOverride exception = stored.get(date);
            result.add(new EffectiveDay(
                    date,
                    exception == null ? defaultWindows(date) : toWindows(exception.getWindows()),
                    exception != null));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<TimeWindow> effectiveWindows(LocalDate date) {
        return overrides.findById(date)
                .map(value -> toWindows(value.getWindows()))
                .orElseGet(() -> defaultWindows(date));
    }

    /** Horas que os clientes podem marcar: retira a pausa de almoço, que só a equipa pode ocupar. Ao domingo não há pausa. */
    @Transactional(readOnly = true)
    public List<TimeWindow> customerWindows(LocalDate date) {
        List<TimeWindow> open = effectiveWindows(date);
        if (date.getDayOfWeek() == DayOfWeek.SUNDAY) return open;
        List<TimeWindow> result = new ArrayList<>();
        for (TimeWindow window : open) {
            LocalTime start = LocalTime.parse(window.start()), end = LocalTime.parse(window.end());
            if (!start.isBefore(LUNCH_END) || !end.isAfter(LUNCH_START)) {
                result.add(window);
                continue;
            }
            if (start.isBefore(LUNCH_START)) result.add(new TimeWindow(window.start(), LUNCH_START.toString()));
            if (end.isAfter(LUNCH_END)) result.add(new TimeWindow(LUNCH_END.toString(), window.end()));
        }
        return result;
    }

    @Transactional
    public void saveOverrides(List<DailyOverride> changes) {
        if (changes == null || changes.isEmpty() || changes.size() > 366) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indique entre 1 e 366 datas para alterar.");
        }
        Set<LocalDate> dates = new HashSet<>();
        var sanitized = new ArrayList<DailyOverride>(changes.size());
        for (DailyOverride change : changes) {
            if (change == null || change.date() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dados inválidos para a alteração de horários.");
            }
            if (!dates.add(change.date())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "A mesma data não pode aparecer mais de uma vez.");
            }
            sanitized.add(new DailyOverride(change.date(), sanitize(change.windows())));
        }

        staff.lockAllForBooking();
        for (DailyOverride change : sanitized) validateNoConflicts(change);

        var existing = overrides.findAllById(dates).stream()
                .collect(Collectors.toMap(ClinicScheduleOverride::getDate, Function.identity()));
        var entities = sanitized.stream().map(change -> {
            ClinicScheduleOverride entity = existing.get(change.date());
            List<Window> windows = change.windows().stream()
                    .map(window -> new Window(LocalTime.parse(window.start()), LocalTime.parse(window.end())))
                    .toList();
            if (entity == null) return new ClinicScheduleOverride(change.date(), windows);
            entity.setWindows(windows);
            return entity;
        }).toList();
        overrides.saveAll(entities);
    }

    @Transactional
    public void resetOverride(LocalDate date) {
        staff.lockAllForBooking();
        if (overrides.existsById(date)) {
            validateNoConflicts(new DailyOverride(date, defaultWindows(date)));
            overrides.deleteById(date);
        }
    }

    private void validateNoConflicts(DailyOverride change) {
        LocalDate date = change.date();
        Instant from = date.atStartOfDay(properties.zone()).toInstant();
        Instant to = date.plusDays(1).atStartOfDay(properties.zone()).toInstant();
        List<TimeWindow> newWindows = change.windows();
        for (Booking booking : bookings.findGlobalOverlapping(BookingStatus.CONFIRMED, from, to)) {
            boolean fits = newWindows.stream().anyMatch(window -> {
                Instant windowStart = date.atTime(LocalTime.parse(window.start())).atZone(properties.zone()).toInstant();
                Instant windowEnd = date.atTime(LocalTime.parse(window.end())).atZone(properties.zone()).toInstant();
                return !booking.getStartsAt().isBefore(windowStart) && !booking.getEndsAt().isAfter(windowEnd);
            });
            if (!fits) {
                String time = booking.getStartsAt().atZone(properties.zone()).toLocalTime().toString();
                throw new ApiException(HttpStatus.CONFLICT,
                        "Existem marcações confirmadas incompatíveis com o novo horário em " + date + " às " + time + ". Altere-as manualmente antes de guardar.");
            }
        }
    }

    private static List<TimeWindow> defaultWindows(LocalDate date) {
        if (isNationalHoliday(date)) return List.of();
        return regularWindows(date.getDayOfWeek());
    }

    static List<TimeWindow> regularWindows(DayOfWeek day) {
        if (day == DayOfWeek.MONDAY) return List.of();
        if (day == DayOfWeek.SUNDAY) return List.of(new TimeWindow("09:00", "16:00"));
        if (day == DayOfWeek.SATURDAY) return List.of(new TimeWindow("09:00", "18:00"));
        return List.of(new TimeWindow("10:00", "20:00"));
    }

    private static boolean isNationalHoliday(LocalDate date) {
        if (Set.of("01-01", "04-25", "05-01", "06-10", "08-15", "10-05", "11-01", "12-01", "12-08", "12-25")
                .contains(date.toString().substring(5))) return true;
        LocalDate easter = easterSunday(date.getYear());
        return date.equals(easter.minusDays(2)) || date.equals(easter) || date.equals(easter.plusDays(60));
    }

    private static LocalDate easterSunday(int year) {
        int a = year % 19, b = year / 100, c = year % 100;
        int d = b / 4, e = b % 4, f = (b + 8) / 25;
        int g = (b - f + 1) / 3, h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int month = (h + l - 7 * m + 114) / 31;
        int day = (h + l - 7 * m + 114) % 31 + 1;
        return LocalDate.of(year, month, day);
    }

    private static void validateRange(LocalDate from, LocalDate to, int maxDays) {
        if (from == null || to == null || from.isAfter(to) || from.plusDays(maxDays - 1L).isBefore(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Intervalo de datas inválido.");
        }
    }

    private static List<TimeWindow> toWindows(List<Window> windows) {
        return windows.stream().map(window -> new TimeWindow(window.getStart().toString(), window.getEnd().toString())).toList();
    }

    private static List<TimeWindow> sanitize(List<TimeWindow> windows) {
        if (windows == null) {
            return List.of();
        }
        List<TimeWindow> valid = new ArrayList<>();
        for (TimeWindow window : windows) {
            if (window == null || window.start() == null || window.end() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Indique uma hora de abertura e de fecho para cada intervalo.");
            }
            LocalTime start;
            LocalTime end;
            try {
                start = LocalTime.parse(window.start().trim());
                end = LocalTime.parse(window.end().trim());
            } catch (Exception e) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Hora inválida: " + window.start() + " - " + window.end());
            }
            if (!start.isBefore(end)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "A hora de fim tem de ser depois da hora de início.");
            }
            valid.add(new TimeWindow(start.toString(), end.toString()));
        }

        valid.sort(Comparator.comparing(w -> LocalTime.parse(w.start())));
        List<TimeWindow> merged = new ArrayList<>();
        for (TimeWindow window : valid) {
            if (merged.isEmpty()) {
                merged.add(window);
                continue;
            }
            TimeWindow last = merged.getLast();
            LocalTime lastEnd = LocalTime.parse(last.end());
            LocalTime currentStart = LocalTime.parse(window.start());
            if (!currentStart.isBefore(lastEnd)) {
                merged.add(window);
                continue;
            }
            throw new ApiException(HttpStatus.BAD_REQUEST, "Os intervalos não podem sobrepor-se.");
        }
        return merged;
    }
}
