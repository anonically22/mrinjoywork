CREATE TABLE IF NOT EXISTS case_ref_counters (
  ip_type   text NOT NULL REFERENCES ip_types(code),
  year      int NOT NULL,
  last_num  int NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_type, year)
);
