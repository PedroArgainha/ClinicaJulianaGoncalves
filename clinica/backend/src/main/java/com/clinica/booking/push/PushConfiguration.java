package com.clinica.booking.push;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
@Configuration
public class PushConfiguration {
 @Bean public ThreadPoolTaskScheduler pushScheduler(){var scheduler=new ThreadPoolTaskScheduler();scheduler.setPoolSize(1);scheduler.setThreadNamePrefix("booking-push-");return scheduler;}
}
