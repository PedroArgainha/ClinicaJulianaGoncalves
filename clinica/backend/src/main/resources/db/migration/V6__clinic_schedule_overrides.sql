create table clinic_schedule_overrides (
    override_date date primary key
);

create table clinic_schedule_override_windows (
    override_date date not null references clinic_schedule_overrides (override_date) on delete cascade,
    window_order integer not null,
    start_time time not null,
    end_time time not null,
    primary key (override_date, window_order),
    check (start_time < end_time)
);