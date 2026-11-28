package com.clinica.booking.security;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.web.ApiException;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.List;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.filter.OncePerRequestFilter;
public class SessionAuthenticationFilter extends OncePerRequestFilter {
 private final EmailAuthService auth;private final StaffRepository staff;private final LocalDevelopmentAccess local;
 public SessionAuthenticationFilter(EmailAuthService auth,StaffRepository staff,LocalDevelopmentAccess local){this.auth=auth;this.staff=staff;this.local=local;}
 public static String cookie(HttpServletRequest req,String name){if(req.getCookies()!=null)for(var c:req.getCookies())if(c.getName().equals(name))return c.getValue();return null;}
 @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException{
  var identity=auth.authenticate(cookie(req,"CLINICA_SESSION"),!req.getRequestURI().endsWith("/new-count")&&!req.getRequestURI().equals("/api/auth/me")&&!req.getRequestURI().equals("/api/auth/csrf"));
  if(identity==null&&local!=null)identity=local.identity(req);
  if(identity!=null){var account=staff.findById(identity.id()).orElseThrow();var authentication=new UsernamePasswordAuthenticationToken(identity,null,List.of(new SimpleGrantedAuthority("ROLE_"+account.getRole().name())));SecurityContextHolder.getContext().setAuthentication(authentication);
   if(account.getRole()==com.clinica.booking.domain.Role.OWNER&&req.getRequestURI().startsWith("/api/owner/staff")&&!List.of("GET","HEAD","OPTIONS").contains(req.getMethod()))try{auth.requireFresh(identity);}catch(ApiException e){res.setStatus(428);res.setCharacterEncoding("UTF-8");res.setContentType("application/json");res.getWriter().write("{\"message\":\"Confirme o seu acesso por email antes de gerir contas.\"}");return;}
  }
  chain.doFilter(req,res);
 }
}
