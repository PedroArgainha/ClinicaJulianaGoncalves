package com.clinica.booking.web;

import com.clinica.booking.service.ClinicScheduleService;
import com.clinica.booking.service.ClinicScheduleService.DailyOverride;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/owner/schedule")
public class ClinicScheduleController {
    private final ClinicScheduleService service;

    public ClinicScheduleController(ClinicScheduleService service) {
        this.service = service;
    }

    @GetMapping("/overrides")
    public List<DailyOverride> overrides(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.overrides(from, to);
    }

    @GetMapping("/effective")
    public List<ClinicScheduleService.EffectiveDay> effective(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.effectiveDays(from, to);
    }

    @PutMapping("/overrides")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateOverrides(@RequestBody List<DailyOverride> changes) {
        service.saveOverrides(changes);
    }

    @DeleteMapping("/overrides/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        service.resetOverride(date);
    }
}