package com.clinica.booking.repo;

import com.clinica.booking.domain.Staff;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StaffRepository extends JpaRepository<Staff, Long> {

    Optional<Staff> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<Staff> findAllByOrderByNameAsc();

    /** Bloqueia todas as colaboradoras numa ordem estável para serializar reservas. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Staff s order by s.id asc")
    List<Staff> lockAllForBooking();

    /** Bloqueia a linha da colaboradora até ao fim da transação, para evitar marcações em duplicado. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Staff s where s.id = :id")
    Optional<Staff> findByIdForUpdate(@Param("id") Long id);
}
