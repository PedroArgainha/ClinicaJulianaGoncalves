CREATE TABLE staff_absences (
 id BIGSERIAL PRIMARY KEY,
 staff_id BIGINT NOT NULL REFERENCES staff(id),
 absence_date DATE NOT NULL,
 start_time TIME NOT NULL,
 end_time TIME NOT NULL,
 CHECK (start_time < end_time)
);
CREATE INDEX staff_absences_date_idx ON staff_absences(absence_date, staff_id);
