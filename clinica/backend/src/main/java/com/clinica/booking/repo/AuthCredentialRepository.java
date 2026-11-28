package com.clinica.booking.repo;
import com.clinica.booking.domain.AuthCredential;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
public interface AuthCredentialRepository extends JpaRepository<AuthCredential,String> {
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select c from AuthCredential c where c.tokenHash=:hash")
 Optional<AuthCredential> lock(@Param("hash") String hash);
 @Modifying @Query("delete from AuthCredential c where c.staffId=:id and c.kind=:kind")
 void deleteKind(@Param("id") Long id,@Param("kind") String kind);
}
