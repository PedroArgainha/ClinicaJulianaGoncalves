package com.clinica.booking;
import com.clinica.booking.service.SecurityMailService;
import com.clinica.booking.config.AppProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcBuilderCustomizer;
import org.springframework.test.web.servlet.MockMvc;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
public class AuthTestSupport {
 static final Map<String,String> codes=new ConcurrentHashMap<>(),links=new ConcurrentHashMap<>();
 @TestConfiguration public static class Config {
  @Bean @Primary SecurityMailService testSecurityMail(ObjectProvider<JavaMailSender> sender,AppProperties props){return new SecurityMailService(sender,props){
   @Override public void sendCode(String email,String code){codes.put(email,code);}
   @Override public void sendLink(String email,String url,boolean invite){links.put(email,url);}
  };}
  @Bean org.springframework.core.task.TaskExecutor taskExecutor(){return new org.springframework.core.task.SyncTaskExecutor();}
  @Bean MockMvcBuilderCustomizer csrfByDefault(){return builder->builder.defaultRequest(get("/").with(csrf()));}
 }
 public static String login(MockMvc mvc,ObjectMapper json,String email,String password)throws Exception{
  var start=mvc.perform(post("/api/auth/login").contentType("application/json").content(json.writeValueAsString(Map.of("email",email,"password",password)))).andExpect(status().isOk());
  String challenge=json.readTree(start.andReturn().getResponse().getContentAsString()).get("challengeId").asText();
  return mvc.perform(post("/api/auth/verify").contentType("application/json").content(json.writeValueAsString(Map.of("challengeId",challenge,"code",codes.get(email),"rememberDevice",false)))).andExpect(status().isOk()).andReturn().getResponse().getCookie("CLINICA_SESSION").getValue();
 }
 public static void accept(MockMvc mvc,ObjectMapper json,String email,String password)throws Exception{
  String token=links.get(email).split("token=")[1];
  mvc.perform(post("/api/auth/set-password").contentType("application/json").content(json.writeValueAsString(Map.of("token",token,"password",password,"invitation",true)))).andExpect(status().isOk());
 }
}
