INSERT INTO ip_statuses (ip_type, code, label, sort_order, is_terminal) VALUES
  -- patent
  ('patent', 'filed', 'Filed', 1, false),
  ('patent', 'published', 'Published', 2, false),
  ('patent', 'examination_requested', 'Examination requested', 3, false),
  ('patent', 'fer_issued', 'First examination report issued', 4, false),
  ('patent', 'response_filed', 'Response filed', 5, false),
  ('patent', 'granted', 'Granted', 6, true),
  ('patent', 'refused', 'Refused', 7, true),
  ('patent', 'withdrawn', 'Withdrawn', 8, true),
  ('patent', 'lapsed', 'Lapsed', 9, true),

  -- trademark
  ('trademark', 'filed', 'Filed', 1, false),
  ('trademark', 'examination_report', 'Examination report', 2, false),
  ('trademark', 'objection_responded', 'Objection responded', 3, false),
  ('trademark', 'advertised', 'Advertised', 4, false),
  ('trademark', 'opposed', 'Opposed', 5, false),
  ('trademark', 'registered', 'Registered', 6, true),
  ('trademark', 'refused', 'Refused', 7, true),
  ('trademark', 'withdrawn', 'Withdrawn', 8, true),
  ('trademark', 'expired', 'Expired', 9, true),

  -- design
  ('design', 'filed', 'Filed', 1, false),
  ('design', 'examination', 'Examination', 2, false),
  ('design', 'objection_responded', 'Objection responded', 3, false),
  ('design', 'registered', 'Registered', 4, true),
  ('design', 'refused', 'Refused', 5, true),
  ('design', 'withdrawn', 'Withdrawn', 6, true),
  ('design', 'expired', 'Expired', 7, true),

  -- copyright
  ('copyright', 'filed', 'Filed', 1, false),
  ('copyright', 'objection', 'Objection', 2, false),
  ('copyright', 'objection_responded', 'Objection responded', 3, false),
  ('copyright', 'registered', 'Registered', 4, true),
  ('copyright', 'refused', 'Refused', 5, true),
  ('copyright', 'withdrawn', 'Withdrawn', 6, true),

  -- gi
  ('gi', 'filed', 'Filed', 1, false),
  ('gi', 'examination', 'Examination', 2, false),
  ('gi', 'advertised_in_journal', 'Advertised in journal', 3, false),
  ('gi', 'registered', 'Registered', 4, true),
  ('gi', 'refused', 'Refused', 5, true),
  ('gi', 'withdrawn', 'Withdrawn', 6, true);
