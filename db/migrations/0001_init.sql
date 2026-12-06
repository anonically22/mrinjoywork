CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS schema_migrations (
  name        text PRIMARY KEY,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username        citext UNIQUE NOT NULL,
  full_name       text NOT NULL,
  email           citext UNIQUE NOT NULL,
  password_hash   text NOT NULL,
  role            text NOT NULL CHECK (role IN ('dev','admin','staff')),
  is_active       boolean NOT NULL DEFAULT true,
  must_change_pw  boolean NOT NULL DEFAULT true,
  failed_logins   int NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  created_by      uuid REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_login_at   timestamptz
);

CREATE TABLE sessions (
  token_hash  text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  last_seen   timestamptz NOT NULL DEFAULT now(),
  ip          inet,
  user_agent  text
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

CREATE TABLE ip_types (
  code                    text PRIMARY KEY,
  name                    text NOT NULL,
  term_basis              text NOT NULL CHECK (term_basis IN ('from_filing','from_registration','author_life_plus')),
  term_years              int,
  author_life_plus_years  int,
  renewal_kind            text NOT NULL CHECK (renewal_kind IN ('none','annual_fee','term_renewal','extension')),
  renewal_period_years    int,
  max_total_years         int,
  annual_fee_from_year    int,
  window_before_months    int NOT NULL DEFAULT 0,
  grace_after_months      int NOT NULL DEFAULT 0,
  notes                   text,
  verified_on             date,
  verified_by             text,
  updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ip_statuses (
  ip_type      text NOT NULL REFERENCES ip_types(code),
  code         text NOT NULL,
  label        text NOT NULL,
  sort_order   int NOT NULL,
  is_terminal  boolean NOT NULL DEFAULT false,
  PRIMARY KEY (ip_type, code)
);

CREATE TABLE clients (
  id          bigserial PRIMARY KEY,
  name        text NOT NULL,
  email       citext,
  phone       text,
  address     text,
  notes       text,
  created_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cases (
  id                bigserial PRIMARY KEY,
  internal_ref      text UNIQUE NOT NULL,
  ip_type           text NOT NULL REFERENCES ip_types(code),
  client_id         bigint REFERENCES clients(id),
  applicant_name    text NOT NULL,
  application_no    text,
  application_date  date NOT NULL,
  title             text,
  jurisdiction      text NOT NULL DEFAULT 'IN',
  current_status    text NOT NULL,
  status_changed_at date NOT NULL DEFAULT current_date,
  grant_date        date,
  type_data         jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes             text,
  is_archived       boolean NOT NULL DEFAULT false,
  created_by        uuid REFERENCES users(id),
  updated_by        uuid REFERENCES users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (ip_type, current_status) REFERENCES ip_statuses(ip_type, code)
);
CREATE INDEX cases_type_status_idx ON cases (ip_type, current_status) WHERE NOT is_archived;
CREATE INDEX cases_app_no_idx ON cases (application_no);
CREATE INDEX cases_applicant_idx ON cases (applicant_name);

CREATE TABLE case_events (
  id          bigserial PRIMARY KEY,
  case_id     bigint NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  status_code text NOT NULL,
  event_date  date NOT NULL,
  note        text,
  changed_by  uuid REFERENCES users(id),
  changed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX case_events_case_idx ON case_events (case_id, event_date);

CREATE TABLE deadlines (
  id            bigserial PRIMARY KEY,
  case_id       bigint NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('renewal_window_opens','annual_fee_due','renewal_due','grace_ends','term_expiry','custom')),
  due_date      date NOT NULL,
  label         text NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','waived')),
  generated     boolean NOT NULL DEFAULT true,
  completed_at  timestamptz,
  completed_by  uuid REFERENCES users(id)
);
CREATE INDEX deadlines_open_due_idx ON deadlines (due_date) WHERE status = 'open';

CREATE TABLE notification_recipients (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  email      citext UNIQUE NOT NULL,
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id            bigserial PRIMARY KEY,
  kind          text NOT NULL CHECK (kind IN ('team_alert','client_notice','system')),
  deadline_id   bigint REFERENCES deadlines(id) ON DELETE CASCADE,
  case_id       bigint REFERENCES cases(id) ON DELETE CASCADE,
  offset_days   int,
  to_email      citext NOT NULL,
  subject       text NOT NULL,
  body_text     text NOT NULL,
  status        text NOT NULL CHECK (status IN ('draft','sent','failed')),
  provider_id   text,
  error         text,
  created_by    uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  sent_at       timestamptz
);
CREATE UNIQUE INDEX notifications_team_once
  ON notifications (deadline_id, offset_days, to_email)
  WHERE kind = 'team_alert' AND status = 'sent';

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  user_id     uuid REFERENCES users(id),
  action      text NOT NULL,
  entity      text,
  entity_id   text,
  details     jsonb,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_created_idx ON audit_log (created_at);
