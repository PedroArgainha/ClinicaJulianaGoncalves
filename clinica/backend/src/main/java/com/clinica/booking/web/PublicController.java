package com.clinica.booking.web;

import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.Category;
import com.clinica.booking.domain.Treatment;
import com.clinica.booking.repo.CategoryRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.BookingService;
import com.clinica.booking.service.SlotService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class PublicController {

    public record CategoryView(Long id, String name, String description, String imageUrl) {

        public static CategoryView of(Category c) {
            return new CategoryView(c.getId(), c.getName(), c.getDescription(), c.getImageUrl());
        }
    }

    public record TreatmentView(
            Long id,
            String name,
            String description,
            int durationMinutes,
            int priceCents,
            List<Long> staffIds,
            boolean active,
            Long categoryId,
            String imageUrl, String navigationCategory, String subcategory, boolean requiresContact, boolean withoutStaff) {

        public static TreatmentView forOwner(Treatment t) {
            return new TreatmentView(t.getId(), t.getName(), t.getDescription(), t.getDurationMinutes(),
                    t.getPriceCents(), t.getQualifiedStaff().stream().map(com.clinica.booking.domain.Staff::getId).toList(),
                    t.isActive(), t.getCategory() == null ? null : t.getCategory().getId(), t.getImageUrl(), t.getNavigationCategory(), t.getSubcategory(), t.isRequiresContact(), t.isWithoutStaff());
        }

    }

    /** Vista do catálogo público: não expõe identificadores da equipa, só se o serviço aceita marcação online. */
    public record PublicTreatmentView(
            Long id,
            String name,
            String description,
            int durationMinutes,
            int priceCents,
            boolean bookable,
            boolean active,
            Long categoryId,
            String imageUrl, String navigationCategory, String subcategory, boolean requiresContact) {

        public static PublicTreatmentView of(Treatment t) {
            return new PublicTreatmentView(
                    t.getId(),
                    t.getName(),
                    t.getDescription(),
                    t.getDurationMinutes(),
                    t.getPriceCents(),
                    t.isOnlineBookable(),
                    t.isActive(),
                    t.getCategory() == null ? null : t.getCategory().getId(),
                    t.getImageUrl(), t.getNavigationCategory(), t.getSubcategory(), t.isRequiresContact());
        }
    }

    public record BookingRequest(
            @NotNull(message = "Escolha um serviço.") Long treatmentId,
            @NotNull(message = "Escolha um horário.") Instant startsAt,
            @NotBlank(message = "Indique o seu nome.") @Size(max = 120, message = "O nome é demasiado longo.") String customerName,
            @Email(message = "Indique um email válido.") @Size(max = 200) String customerEmail,
            @Size(max = 40) String customerPhone,
            boolean reminderRequested, Long campaignOfferId, @jakarta.validation.constraints.Min(0) Integer expectedPriceCents,
            @Size(max=2000, message="As notas podem ter até 2000 caracteres.") String notes) {}

    public record BookingConfirmation(
            Long id, String treatmentName, Instant startsAt, String customerEmail, String customerPhone,
            Integer priceCents, Integer originalPriceCents, java.math.BigDecimal discountPercentage, String campaignTitle, String notes) {}

    private final com.clinica.booking.repo.BookingRepository bookingRepository;
    private final TreatmentRepository treatments;
    private final CategoryRepository categories;
    private final SlotService slots;
    private final BookingService bookings;
    private final com.clinica.booking.service.BookingPricingService pricing;
    private final com.clinica.booking.security.AuthRateLimiter rates;
    private static final String BOOKING_LIMIT = "Atingiu o limite de marcações online. Para marcar mais, contacte a clínica pelo 916 216 014.";

    public PublicController(
            TreatmentRepository treatments,
            CategoryRepository categories,
            SlotService slots,
            BookingService bookings, com.clinica.booking.service.BookingPricingService pricing, com.clinica.booking.repo.BookingRepository bookingRepository,
            com.clinica.booking.security.AuthRateLimiter rates) {
        this.rates = rates;
        this.treatments = treatments;
        this.categories = categories;
        this.slots = slots;
        this.bookings = bookings;
        this.pricing = pricing;
        this.bookingRepository = bookingRepository;
    }

    @GetMapping("/categories")
    @Transactional(readOnly = true)
    public List<CategoryView> categories() {
        return categories.findAllByOrderBySortOrderAscNameAsc().stream()
                .map(CategoryView::of)
                .toList();
    }

    @GetMapping("/services")
    @Transactional(readOnly = true)
    public List<PublicTreatmentView> services() {
        return treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().stream()
                .map(PublicTreatmentView::of)
                .toList();
    }

    /** Só serviços reserváveis e reservas confirmadas; sem expor dados de clientes. */
    @GetMapping("/services/popular")
    @Transactional(readOnly = true)
    public List<PublicTreatmentView> popularServices() {
        var available = treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().stream().filter(Treatment::isOnlineBookable)
                .collect(java.util.stream.Collectors.toMap(Treatment::getId, t -> t));
        return bookingRepository.findMostBookedTreatmentIds(com.clinica.booking.domain.BookingStatus.CONFIRMED).stream()
                .filter(available::containsKey).limit(9).map(id -> PublicTreatmentView.of(available.get(id))).toList();
    }

    @GetMapping("/services/{id}/days")
    @Transactional(readOnly = true)
    public List<SlotService.Day> days(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(defaultValue = "21") int days) {
        LocalDate start = from != null ? from : LocalDate.now();
        return slots.freeDays(activeTreatment(id), start, days);
    }

    @GetMapping("/services/{id}/slots")
    @Transactional(readOnly = true)
    public List<SlotService.Slot> slots(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return slots.freeSlots(activeTreatment(id), date);
    }

    @GetMapping("/services/{id}/availability")
    @Transactional(readOnly=true)
    public List<SlotService.SlotAvailability> availability(@PathVariable Long id,
            @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate date) {
        return slots.slotAvailability(activeTreatment(id),date);
    }

    @GetMapping("/services/{id}/quote")
    public com.clinica.booking.service.BookingPricingService.Quote quote(@PathVariable Long id,
            @RequestParam(required=false) Long campaignOfferId,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate date) {
        return pricing.quote(id,campaignOfferId,date);
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingConfirmation book(@Valid @RequestBody BookingRequest req, jakarta.servlet.http.HttpServletRequest http) {
        limitBookings(http.getRemoteAddr(), req.customerEmail(), req.customerPhone());
        Booking b = bookings.book(req.treatmentId(), req.startsAt(), req.customerName(), req.customerEmail(), req.customerPhone(), req.reminderRequested(), req.campaignOfferId(), req.expectedPriceCents(), req.notes());
        return new BookingConfirmation(
                b.getId(),
                b.getTreatment().getName(),
                b.getStartsAt(),
                b.getCustomerEmail(),
                b.getCustomerPhone(), b.getPriceCents(), b.getOriginalPriceCents(), b.getDiscountPercentage(), b.getCampaignTitle(), b.getNotes());
    }

    /** Impede que alguém encha a agenda ou gaste os créditos de email/SMS com reservas em massa. */
    private void limitBookings(String ip, String email, String phone) {
        rates.hit("booking-ip-hour:" + ip, 6, java.time.Duration.ofHours(1), BOOKING_LIMIT);
        rates.hit("booking-ip-day:" + ip, 15, java.time.Duration.ofDays(1), BOOKING_LIMIT);
        if (email != null && !email.isBlank()) {
            rates.hit("booking-email:" + email.trim().toLowerCase(java.util.Locale.ROOT), 4, java.time.Duration.ofDays(1), BOOKING_LIMIT);
        }
        String digits = phone == null ? "" : phone.replaceAll("\\D", "");
        if (digits.length() > 9) digits = digits.substring(digits.length() - 9);
        if (!digits.isEmpty()) {
            rates.hit("booking-phone:" + digits, 4, java.time.Duration.ofDays(1), BOOKING_LIMIT);
        }
    }

    private Treatment activeTreatment(Long id) {
        return treatments
                .findWithStaffById(id)
                .filter(t -> t.isOnlineBookable())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
    }
}
