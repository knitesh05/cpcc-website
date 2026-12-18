CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'teacher', 'owner')),
  username VARCHAR(100) UNIQUE,
  first_name VARCHAR(100) NOT NULL DEFAULT '',
  last_name VARCHAR(100) NOT NULL DEFAULT '',
  full_name VARCHAR(220) NOT NULL,
  email VARCHAR(255) UNIQUE,
  mobile VARCHAR(20) UNIQUE,
  password_hash TEXT NOT NULL,
  gender VARCHAR(20),
  date_of_birth DATE,
  course VARCHAR(100),
  city VARCHAR(100),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  registration_status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (registration_status IN ('pending', 'approved')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  mobile_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS registration_status VARCHAR(20) NOT NULL DEFAULT 'approved';
ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_designation VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_joining_date DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_salary NUMERIC(12,2) NOT NULL DEFAULT 0;
UPDATE users
SET staff_joining_date = created_at::date
WHERE role = 'teacher' AND staff_joining_date IS NULL;

CREATE TABLE IF NOT EXISTS otps (
  id SERIAL PRIMARY KEY,
  channel VARCHAR(20) NOT NULL,
  target VARCHAR(255) NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash',
  receipt_number VARCHAR(100),
  note TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed')),
  submission_id VARCHAR(100),
  recorded_by INTEGER REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE payments ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'confirmed';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS submission_id VARCHAR(100);

CREATE TABLE IF NOT EXISTS fee_plans (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  total_fee NUMERIC(12,2) NOT NULL CHECK (total_fee >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  note TEXT,
  updated_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100),
  entity_id INTEGER,
  details JSONB,
  ip_address VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_salary_periods (
  id SERIAL PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_month DATE NOT NULL CHECK (EXTRACT(DAY FROM period_month) = 1),
  salary_amount NUMERIC(12,2) NOT NULL CHECK (salary_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (staff_id, period_month)
);

CREATE TABLE IF NOT EXISTS staff_salary_payments (
  id SERIAL PRIMARY KEY,
  salary_period_id INTEGER NOT NULL REFERENCES staff_salary_periods(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash',
  receipt_number VARCHAR(100),
  note TEXT,
  recorded_by INTEGER REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_activity_sessions (
  id BIGSERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  login_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  logout_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  is_visible BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS student_activity_events (
  id BIGSERIAL PRIMARY KEY,
  session_id BIGINT NOT NULL REFERENCES student_activity_sessions(id) ON DELETE CASCADE,
  event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('login', 'activity_started', 'click', 'logout')),
  section VARCHAR(40) NOT NULL,
  event_label VARCHAR(160) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_lesson_completions (
  id BIGSERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_key VARCHAR(100) NOT NULL,
  lesson_key VARCHAR(100) NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_key, lesson_key)
);

CREATE TABLE IF NOT EXISTS student_course_progress (
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_key VARCHAR(100) NOT NULL,
  last_lesson_key VARCHAR(100) NOT NULL,
  position_seconds INTEGER NOT NULL DEFAULT 0 CHECK (position_seconds >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, course_key)
);

CREATE TABLE IF NOT EXISTS study_materials (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL,
  description TEXT NOT NULL,
  resource_url TEXT NOT NULL CHECK (resource_url ~ '^https://'),
  resource_type VARCHAR(20) NOT NULL CHECK (resource_type IN ('pdf', 'portal', 'practice', 'video')),
  source_name VARCHAR(120) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_registration_status ON users(role, registration_status, active);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_mobile ON users(mobile);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_submission_id ON payments(submission_id) WHERE submission_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_staff_salary_periods_staff_month ON staff_salary_periods(staff_id, period_month);
CREATE INDEX IF NOT EXISTS idx_staff_salary_payments_period ON staff_salary_payments(salary_period_id);
CREATE INDEX IF NOT EXISTS idx_student_activity_sessions_student_login ON student_activity_sessions(student_id, login_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_activity_events_session_created ON student_activity_events(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_lesson_completions_student_course ON student_lesson_completions(student_id, course_key);
CREATE INDEX IF NOT EXISTS idx_study_materials_active_category ON study_materials(active, category);
