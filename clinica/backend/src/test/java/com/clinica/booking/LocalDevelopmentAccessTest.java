package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.security.*;
import java.time.Clock;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
class LocalDevelopmentAccessTest {
 private final StaffRepository staff=mock(StaffRepository.class);
 private final AppProperties props=mock(AppProperties.class);
 private final AuthSettings settings=new AuthSettings(false,"http://localhost:5173",1);
 private LocalDevelopmentAccess access(){when(props.ownerEmail()).thenReturn("owner@example.test");return new LocalDevelopmentAccess(staff,props,Clock.systemUTC(),new MockEnvironment().withProperty("server.address","127.0.0.1"),settings);}
 private MockHttpServletRequest request(){var r=new MockHttpServletRequest();r.setServerName("localhost");r.setRemoteAddr("127.0.0.1");return r;}
 @Test void localOwnerIsIdentifiedWithoutCreatingCredentials(){var owner=new Staff();ReflectionTestUtils.setField(owner,"id",7L);owner.setRole(Role.OWNER);when(staff.findByEmailIgnoreCase("owner@example.test")).thenReturn(Optional.of(owner));assertEquals(7L,access().identity(request()).id());owner.setActive(false);assertNull(access().identity(request()));}
 @Test void externalRequestsAndSpoofedForwardingCannotUseTheShortcut(){var a=access();var r=request();r.setRemoteAddr("203.0.113.1");r.addHeader("X-Forwarded-For","127.0.0.1");assertNull(a.identity(r));r=request();r.setServerName("public.example");assertNull(a.identity(r));r=request();r.addHeader("Origin","https://external.example");assertNull(a.identity(r));verifyNoInteractions(staff);}
 @Test void existingSingleOwnerWorksEvenWhenSeedEmailChanged(){
  var owner=new Staff();ReflectionTestUtils.setField(owner,"id",1L);owner.setRole(Role.OWNER);owner.setEmail("marta@clinica.local");
  when(staff.findByEmailIgnoreCase("owner@example.test")).thenReturn(Optional.empty());
  when(staff.findAllByOrderByNameAsc()).thenReturn(java.util.List.of(owner));
  assertEquals(1L,access().identity(request()).id());
  var other=new Staff();other.setRole(Role.OWNER);
  when(staff.findAllByOrderByNameAsc()).thenReturn(java.util.List.of(owner,other));
  assertNull(access().identity(request()),"Não escolher uma conta arbitrária se houver várias proprietárias.");
 }
 @Test void unsafeBindingFailsAtStartup(){assertThrows(IllegalStateException.class,()->new LocalDevelopmentAccess(staff,props,Clock.systemUTC(),new MockEnvironment().withProperty("server.address","0.0.0.0"),settings));}
 @Test void productionAndDisabledProfilesHaveNoLocalAccessBean(){
  for(String[] profiles:new String[][]{{"production"},{"prod"},{"test"},{"dev","production"},{"dev","prod"}}){runner(profiles,true).run(c->assertEquals(0,c.getBeansOfType(LocalDevelopmentAccess.class).size()));}
  runner(new String[]{"dev"},false).run(c->assertEquals(0,c.getBeansOfType(LocalDevelopmentAccess.class).size()));
  runner(new String[]{"dev"},true).run(c->assertEquals(1,c.getBeansOfType(LocalDevelopmentAccess.class).size()));
 }
 private ApplicationContextRunner runner(String[] profiles,boolean enabled){return new ApplicationContextRunner().withInitializer(c->c.getEnvironment().setActiveProfiles(profiles)).withPropertyValues("server.address=127.0.0.1","app.auth.local-access="+enabled).withBean(StaffRepository.class,()->staff).withBean(AppProperties.class,()->props).withBean(AuthSettings.class,()->settings).withBean(Clock.class,Clock::systemUTC).withUserConfiguration(LocalDevelopmentAccess.class);}
}
