package com.clinica.booking.web;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Availability;
import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.repo.AvailabilityRepository;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.BookingService;
import com.clinica.booking.service.SlotService;
import com.clinica.booking.service.StaffService;
import com.clinica.booking.service.ClinicScheduleService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.Clock;
import java.time.LocalTime;
import java.time.LocalDate;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import org.springframework.web.bind.annotation.RequestParam;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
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
            String customerPhone,
            Instant createdAt, Integer priceCents, Integer originalPriceCents, java.math.BigDecimal discountPercentage, String campaignTitle, String notes) {}

    public record BookingStats(long today, long thisWeek, long createdToday, long previousDay, long previousWeek, long createdPreviousDay) {}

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
    private final ClinicScheduleService clinicSchedule;
    private final Clock clock;
    private final SlotService slots;
    private final TreatmentRepository treatments;

    public StaffController(
            StaffRepository staff,
            BookingRepository bookings,
            AvailabilityRepository availability,
            BookingService bookingService,
            StaffService staffService,
            AppProperties props,
            ClinicScheduleService clinicSchedule, Clock clock, SlotService slots, TreatmentRepository treatments) {
        this.staff = staff;
        this.bookings = bookings;
        this.availability = availability;
        this.bookingService = bookingService;
        this.staffService = staffService;
        this.props = props;
        this.clinicSchedule = clinicSchedule;
        this.clock = clock;
        this.slots = slots;
        this.treatments = treatments;
    }

    @GetMapping
    public Me me(Authentication auth) {
        Staff s = staff.findById(id(auth)).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sessão inválida."));
        return new Me(s.getId(), s.getName(), s.getEmail(), s.getRole().name());
    }

    /** Só leitura: permite sombrear encerramentos na agenda de toda a equipa. */
    @GetMapping("/schedule/effective")
    public List<ClinicScheduleService.EffectiveDay> effectiveSchedule(
            @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return clinicSchedule.effectiveDays(from, to);
    }

    @GetMapping("/bookings")
    @Transactional(readOnly = true)
    public List<BookingView> myBookings(Authentication auth,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to) {
        Instant startOfToday = LocalDate.now(props.zone()).atStartOfDay(props.zone()).toInstant();
        if ((from == null) != (to == null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Indique from e to em conjunto.");
        }
        if (from == null) {
            return bookings.findGlobalUpcoming(BookingStatus.CONFIRMED, startOfToday)
                    .stream().map(StaffController::view).toList();
        }
        if (!from.isBefore(to) || to.isAfter(from.plus(java.time.Duration.ofDays(370)))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Intervalo inválido (máximo 370 dias).");
        }
        return bookings.findGlobalInRange(BookingStatus.CONFIRMED, from, to)
                .stream().map(StaffController::view).toList();
    }

    public record BookingPage(List<BookingView> items, int page, int size, boolean hasNext, boolean hasPrevious, Instant asOf) {}

    /** Listagem limitada no SQL; a Agenda continua a usar o endpoint por intervalo. */
    @GetMapping("/bookings/page")
    @Transactional(readOnly=true)
    public BookingPage reservationsPage(@RequestParam(required=false) Instant from,
            @RequestParam(required=false) Instant to, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size, @RequestParam(defaultValue="desc") String order,
            @RequestParam(defaultValue="") String search, @RequestParam(required=false) Instant asOf) {
        LocalDate today=LocalDate.now(props.zone());
        Instant minimum=today.atStartOfDay(props.zone()).toInstant();
        Instant maximum=today.plusMonths(1).plusDays(1).atStartOfDay(props.zone()).toInstant();
        Instant start=from==null?minimum:from,end=to==null?maximum:to;
        if(start.isBefore(minimum)||end.isAfter(maximum)||!start.isBefore(end))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha um período entre hoje e o mesmo dia do próximo mês.");
        if(page<0||page>10000||size<1||size>20||!(order.equals("asc")||order.equals("desc"))||search.length()>200)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Paginação ou pesquisa inválida.");
        Instant now=Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
        Instant snapshot=asOf==null?now:asOf;
        if(snapshot.isAfter(now))throw new ApiException(HttpStatus.BAD_REQUEST,"Data de consulta inválida.");
        String pattern="%"+search.trim().toLowerCase(java.util.Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_")+"%";
        var direction=order.equals("asc")?org.springframework.data.domain.Sort.Direction.ASC:org.springframework.data.domain.Sort.Direction.DESC;
        var pageable=org.springframework.data.domain.PageRequest.of(page,size,org.springframework.data.domain.Sort.by(direction,"createdAt","id"));
        var result=bookings.findReservationsPage(BookingStatus.CONFIRMED,start,end,snapshot,pattern,pageable);
        return new BookingPage(result.getContent().stream().map(StaffController::view).toList(),page,size,result.hasNext(),result.hasPrevious(),snapshot);
    }

    public record NewBookingCount(long count, Instant asOf) {}

    /** Novas reservas confirmadas por data de criação, sem limitar a data do tratamento. */
    @GetMapping("/bookings/new-count")
    @Transactional(readOnly = true)
    public NewBookingCount newBookings(@RequestParam(required = false) Instant since) {
        // Milissegundos: referência estável no PostgreSQL e no armazenamento do navegador.
        Instant asOf = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
        if (since != null && since.isAfter(asOf)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Data de consulta inválida.");
        }
        return new NewBookingCount(bookings.countCreatedInRange(
                BookingStatus.CONFIRMED, since == null ? Instant.EPOCH : since, asOf), asOf);
    }

    public record BookingOverview(BookingStats stats, List<BookingView> upcoming, List<BookingView> recent) {}

    /** Dashboard lists are limited in SQL: never fetch the entire reservation history. */
    @GetMapping("/bookings/overview")
    @Transactional(readOnly = true)
    public BookingOverview bookingOverview(Authentication auth) {
        return new BookingOverview(bookingStats(auth),
                bookings.findFirst5ByStatusAndStartsAtGreaterThanEqualOrderByStartsAtAscIdAsc(BookingStatus.CONFIRMED, clock.instant())
                        .stream().map(StaffController::view).toList(),
                bookings.findFirst5ByStatusOrderByCreatedAtDescIdDesc(BookingStatus.CONFIRMED)
                        .stream().map(StaffController::view).toList());
    }

    @GetMapping("/bookings/stats")
    @Transactional(readOnly = true)
    public BookingStats bookingStats(Authentication auth) {
        LocalDate today = LocalDate.ofInstant(clock.instant(), props.zone());
        Instant dayFrom = today.atStartOfDay(props.zone()).toInstant();
        Instant dayTo = today.plusDays(1).atStartOfDay(props.zone()).toInstant();
        Instant previousDayFrom = today.minusDays(1).atStartOfDay(props.zone()).toInstant();
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Instant weekFrom = monday.atStartOfDay(props.zone()).toInstant();
        Instant weekTo = monday.plusDays(7).atStartOfDay(props.zone()).toInstant();
        Instant previousWeekFrom = monday.minusDays(7).atStartOfDay(props.zone()).toInstant();
        return new BookingStats(
                bookings.countStartsInRange(BookingStatus.CONFIRMED, dayFrom, dayTo),
                bookings.countStartsInRange(BookingStatus.CONFIRMED, weekFrom, weekTo),
                bookings.countCreatedInRange(BookingStatus.CONFIRMED, dayFrom, dayTo),
                bookings.countStartsInRange(BookingStatus.CONFIRMED, previousDayFrom, dayFrom),
                bookings.countStartsInRange(BookingStatus.CONFIRMED, previousWeekFrom, weekFrom),
                bookings.countCreatedInRange(BookingStatus.CONFIRMED, previousDayFrom, dayFrom));
    }

    /** Marcação criada pela equipa no backoffice: mesmas validações do site, sem o limite de reservas públicas nem a pausa de almoço. */
    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public void createBooking(@Valid @RequestBody PublicController.BookingRequest req) {
        bookingService.book(req.treatmentId(), req.startsAt(), req.customerName(), req.customerEmail(), req.customerPhone(),
                req.reminderRequested(), req.campaignOfferId(), req.expectedPriceCents(), req.notes(), true);
    }

    /** Vagas para a equipa: as do site mais a pausa de almoço. Ao editar, bookingId liberta a hora da própria reserva. */
    @GetMapping("/services/{id}/slots")
    @Transactional(readOnly = true)
    public List<SlotService.Slot> teamSlots(@PathVariable Long id, @RequestParam LocalDate date,
            @RequestParam(required = false) Long bookingId) {
        var treatment = treatments.findWithStaffById(id).filter(t -> t.isOnlineBookable())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
        return slots.teamSlots(treatment, date, bookingId);
    }

    @PostMapping("/bookings/{bookingId}/cancel")
    public void cancel(Authentication auth, @PathVariable Long bookingId) {
        boolean owner = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"));
        bookingService.cancel(bookingId, id(auth), owner);
    }

    public record EditBookingRequest(
            @NotNull Long treatmentId,
            @NotNull Instant startsAt,
            @NotBlank @Size(max = 120) String customerName,
            @Email @Size(max = 200) String customerEmail,
            @Size(max = 40) String customerPhone,
            boolean reminderRequested) {}

    @PutMapping("/bookings/{bookingId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void editBooking(Authentication auth, @PathVariable Long bookingId,
            @Valid @RequestBody EditBookingRequest request) {
        bookingService.edit(bookingId, request.treatmentId(), request.startsAt(),
                request.customerName(), request.customerEmail(), request.customerPhone());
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
                b.getCustomerPhone(),
                b.getCreatedAt(), b.getPriceCents(), b.getOriginalPriceCents(), b.getDiscountPercentage(), b.getCampaignTitle(), b.getNotes());
    }

    private static Long id(Authentication auth) {
        return Long.valueOf(auth.getName());
    }
}
