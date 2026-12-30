package com.clinica.booking.repo;

import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    @EntityGraph(attributePaths = {"treatment"})
    @Query("""
        select b from Booking b where b.status = :status
          and b.startsAt >= :from and b.startsAt < :to and b.createdAt < :asOf
          and (lower(b.customerName) like :search escape '!'
            or lower(b.treatment.name) like :search escape '!'
            or lower(coalesce(b.customerEmail, '')) like :search escape '!'
            or lower(coalesce(b.customerPhone, '')) like :search escape '!')
        """)
    Slice<Booking> findReservationsPage(@Param("status") BookingStatus status,
        @Param("from") Instant from, @Param("to") Instant to, @Param("asOf") Instant asOf,
        @Param("search") String search, Pageable pageable);


    @EntityGraph(attributePaths = {"treatment"})
    List<Booking> findFirst5ByStatusAndStartsAtGreaterThanEqualOrderByStartsAtAscIdAsc(BookingStatus status, Instant from);

    @EntityGraph(attributePaths = {"treatment"})
    List<Booking> findFirst5ByStatusOrderByCreatedAtDescIdDesc(BookingStatus status);

    @Query("select b.treatment.id from Booking b where b.status = :status group by b.treatment.id order by count(b) desc, b.treatment.id asc")
    List<Long> findMostBookedTreatmentIds(@Param("status") BookingStatus status);


    @Query("""
            select b from Booking b
            where b.staff.id = :staffId
              and b.status = :status
              and b.startsAt < :to
              and b.endsAt > :from
            """)
    List<Booking> findActiveOverlapping(
            @Param("staffId") Long staffId,
            @Param("status") BookingStatus status,
            @Param("from") Instant from,
            @Param("to") Instant to);


    @EntityGraph(attributePaths = {"treatment", "treatment.qualifiedStaff"})
    @Query("select distinct b from Booking b where b.status = :status and b.startsAt < :to and b.endsAt > :from")
    List<Booking> findGlobalOverlapping(
        @Param("status") BookingStatus status, @Param("from") Instant from, @Param("to") Instant to);

    @EntityGraph(attributePaths = {"treatment"})
    @Query("select b from Booking b where b.status = :status and b.startsAt < :to and b.endsAt > :from order by b.startsAt asc")
    List<Booking> findGlobalInRange(@Param("status") BookingStatus status,
                                    @Param("from") Instant from,
                                    @Param("to") Instant to);

    @Query("select count(b) from Booking b where b.status = :status and b.startsAt >= :from and b.startsAt < :to")
    long countStartsInRange(@Param("status") BookingStatus status, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select count(b) from Booking b where b.status = :status and b.createdAt >= :from and b.createdAt < :to")
    long countCreatedInRange(@Param("status") BookingStatus status, @Param("from") Instant from, @Param("to") Instant to);

    @EntityGraph(attributePaths = {"treatment"})
    @Query("select b from Booking b where b.status = :status and b.startsAt >= :from order by b.startsAt asc")
    List<Booking> findGlobalUpcoming(@Param("status") BookingStatus status, @Param("from") Instant from);

    @EntityGraph(attributePaths = {"treatment", "staff"})
    List<Booking> findByStaffIdAndStatusAndStartsAtGreaterThanEqualOrderByStartsAtAsc(
            Long staffId, BookingStatus status, Instant from);

    boolean existsByReminderDueAtLessThanEqual(Instant now);

    List<Booking> findByReminderDueAtLessThanEqualOrderByStartsAtAsc(Instant now);

    @EntityGraph(attributePaths = {"treatment"})
    Optional<Booking> findWithRefsById(Long id);
}
