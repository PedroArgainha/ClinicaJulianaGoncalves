package com.clinica.booking.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "clinic_schedule_overrides")
public class ClinicScheduleOverride {

    @Id
    @Column(name = "override_date")
    private LocalDate date;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "clinic_schedule_override_windows", joinColumns = @JoinColumn(name = "override_date"))
    @OrderColumn(name = "window_order")
    private List<Window> windows = new ArrayList<>();

    protected ClinicScheduleOverride() {}

    public ClinicScheduleOverride(LocalDate date, List<Window> windows) {
        this.date = date;
        setWindows(windows);
    }

    public LocalDate getDate() { return date; }
    public List<Window> getWindows() { return windows; }
    public void setWindows(List<Window> windows) { this.windows = new ArrayList<>(windows); }

    @Embeddable
    public static class Window {
        @Column(name = "start_time", nullable = false)
        private LocalTime start;

        @Column(name = "end_time", nullable = false)
        private LocalTime end;

        protected Window() {}

        public Window(LocalTime start, LocalTime end) {
            this.start = start;
            this.end = end;
        }

        public LocalTime getStart() { return start; }
        public LocalTime getEnd() { return end; }
    }
}