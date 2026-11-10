package com.clinica.booking.repo;

import com.clinica.booking.domain.Booking;
import com.clinica.booking.domain.BookingStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {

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
    @Query("select b from Booking b where b.status = :status and b.startsAt >= :from order by b.startsAt asc")
    List<Booking> findGlobalUpcoming(@Param("status") BookingStatus status, @Param("from") Instant from);

    @EntityGraph(attributePaths = {"treatment", "staff"})
    List<Booking> findByStaffIdAndStatusAndStartsAtGreaterThanEqualOrderByStartsAtAsc(
            Long staffId, BookingStatus status, Instant from);

    @EntityGraph(attributePaths = {"treatment"})
    Optional<Booking> findWithRefsById(Long id);
}
