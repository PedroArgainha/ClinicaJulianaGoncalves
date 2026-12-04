package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Role;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.repo.CategoryRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.seed.DataSeeder;
import com.clinica.booking.service.StaffService;
import org.junit.jupiter.api.Test;

class OwnerBootstrapTest {
    private final AppProperties props = mock(AppProperties.class);
    private final StaffRepository staff = mock(StaffRepository.class);
    private final StaffService service = mock(StaffService.class);
    private final DataSeeder seeder = new DataSeeder(props, staff,
            mock(TreatmentRepository.class), mock(CategoryRepository.class), service);

    @Test void emptyDatabaseUsesConfiguredOwnerIdentityAndPassword() {
        when(props.ownerEmail()).thenReturn("owner@example.test");
        when(props.ownerPassword()).thenReturn("a-long-test-password");
        when(props.ownerName()).thenReturn("Pedro");
        when(service.create("Pedro", "owner@example.test", "a-long-test-password", Role.OWNER))
                .thenReturn(new Staff());
        seeder.run(null);
        verify(service).create("Pedro", "owner@example.test", "a-long-test-password", Role.OWNER);
        verifyNoMoreInteractions(service);
    }

    @Test void existingAccountsAreNeverOverwrittenByBootstrap() {
        when(staff.count()).thenReturn(1L);
        seeder.run(null);
        verifyNoInteractions(props, service);
    }

    @Test void shortInitialPasswordCannotCreateOwner() {
        when(props.ownerEmail()).thenReturn("owner@example.test");
        when(props.ownerPassword()).thenReturn("short");
        assertThrows(IllegalStateException.class, () -> seeder.run(null));
        verifyNoInteractions(service);
    }
}
