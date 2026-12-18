require("dotenv").config();

const path = require("path");
const crypto = require("crypto");
const express = require("express");
const session = require("express-session");
const pgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const { zetaPrepCourses } = require("./zeta-prep-config");
const { studyMaterialCategories } = require("./study-materials");

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  store: new pgSession({
    pool,
    tableName: "session",
    createTableIfMissing: true
  }),
  name: "cpcc.sid",
  secret: process.env.SESSION_SECRET || "change-this-session-secret-now",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 12 * 60 * 60 * 1000
  }
}));

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin) {
      const appUrl = new URL(process.env.APP_URL || `http://localhost:${process.env.PORT || 4173}`);
      if (origin !== appUrl.origin) return res.status(403).json({ error: "Invalid request origin" });
    }
  }
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false
});

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user || !roles.includes(req.session.user.role)) {
      return res.status(401).json({ error: "Authentication required" });
    }
    next();
  };
}

function normalizeCourseKey(course) {
  return String(course || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function validateStudyMaterial(body = {}) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const resourceUrl = typeof body.resourceUrl === "string" ? body.resourceUrl.trim() : "";
  const resourceType = typeof body.resourceType === "string" ? body.resourceType.trim() : "";
  const sourceName = typeof body.sourceName === "string" ? body.sourceName.trim() : "";
  let parsedUrl;
  try {
    parsedUrl = new URL(resourceUrl);
  } catch {
    return { error: "Enter a valid HTTPS resource URL" };
  }
  if (!title || title.length > 180 || !description || description.length > 1500 ||
      !sourceName || sourceName.length > 120) {
    return { error: "Title, description and source are required and must fit their field limits" };
  }
  if (!studyMaterialCategories.includes(category)) return { error: "Select a valid material category" };
  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || resourceUrl.length > 2000) {
    return { error: "Resource links must be valid HTTPS URLs without embedded credentials" };
  }
  if (!["pdf", "portal", "practice", "video"].includes(resourceType)) {
    return { error: "Select a valid resource type" };
  }
  return { material: { title, category, description, resourceUrl, resourceType, sourceName } };
}

function getCourseLessonIds(courseKey) {
  const subjects = zetaPrepCourses[courseKey] || [];
  return subjects.flatMap(subject => subject.videoIds);
}

async function getCourseProgress(studentId, course) {
  const courseKey = normalizeCourseKey(course);
  const lessonIds = getCourseLessonIds(courseKey);
  if (!courseKey || !lessonIds.length) {
    return {
      courseKey, totalLessons: 0, completedLessons: 0, remainingLessons: 0,
      percent: 0, completedLessonKeys: [], lastWatched: null
    };
  }
  const [completedResult, lastWatchedResult] = await Promise.all([
    pool.query(
      `SELECT lesson_key FROM student_lesson_completions
       WHERE student_id=$1 AND course_key=$2`,
      [studentId, courseKey]
    ),
    pool.query(
      `SELECT last_lesson_key,position_seconds,updated_at
       FROM student_course_progress WHERE student_id=$1 AND course_key=$2`,
      [studentId, courseKey]
    )
  ]);
  const completedLessonKeys = completedResult.rows
    .map(row => row.lesson_key)
    .filter(lessonKey => lessonIds.includes(lessonKey));
  const completedLessons = completedLessonKeys.length;
  const totalLessons = lessonIds.length;
  return {
    courseKey,
    totalLessons,
    completedLessons,
    remainingLessons: totalLessons - completedLessons,
    percent: Math.round(completedLessons / totalLessons * 100),
    completedLessonKeys,
    lastWatched: lastWatchedResult.rowCount
      ? {
          lessonKey: lastWatchedResult.rows[0].last_lesson_key,
          positionSeconds: Number(lastWatchedResult.rows[0].position_seconds),
          updatedAt: lastWatchedResult.rows[0].updated_at
        }
      : null
  };
}

async function audit(req, action, entityType = null, entityId = null, details = null) {
  await pool.query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, ip_address)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [req.session.user?.id || null, action, entityType, entityId, details, req.ip]
  );
}

function createTransport() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    } : undefined
  });
}

async function sendEmail(to, subject, text) {
  const transport = createTransport();
  if (!transport) return false;
  await transport.sendMail({
    from: process.env.SMTP_FROM || "CPCC <no-reply@example.com>",
    to,
    subject,
    text
  });
  return true;
}

async function publicUser(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return safe;
}

async function exportStudentCsv(req, res) {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const result = await pool.query(
    `SELECT u.id,u.full_name,u.email,u.mobile,u.course,u.created_at,u.active,u.registration_status,
            COALESCE(fp.total_fee,0)-COALESCE(fp.discount,0) AS total_fee,
            COALESCE(paid.paid_amount,0) AS paid_amount,
            GREATEST(COALESCE(fp.total_fee,0)-COALESCE(fp.discount,0)-COALESCE(paid.paid_amount,0),0) AS due_amount,
            COUNT(lc.id)::int AS completed_lessons
     FROM users u LEFT JOIN fee_plans fp ON fp.student_id=u.id
     LEFT JOIN (SELECT student_id,SUM(amount) FILTER (WHERE status='confirmed') AS paid_amount FROM payments GROUP BY student_id) paid ON paid.student_id=u.id
     LEFT JOIN student_lesson_completions lc ON lc.student_id=u.id
       AND lc.course_key=LOWER(TRIM(BOTH '-' FROM REGEXP_REPLACE(BTRIM(u.course), '[^a-zA-Z0-9]+', '-', 'g')))
     WHERE u.role='student'
       AND ($1='' OR concat_ws(' ',u.full_name,u.email,u.mobile,u.course) ILIKE '%'||$1||'%')
     GROUP BY u.id,fp.total_fee,fp.discount,paid.paid_amount
     ORDER BY u.full_name,u.id`,
    [search]
  );
  const headers = ["Student ID","Student Name","Email","Mobile Number","Course Name","Registration Date","Total Course Fees","Total Paid","Remaining Due","Payment Status","LMS Login Status","Course Progress"];
  const escape = value => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g,'""')}"`;
  };
  const rows = result.rows.map(row => {
    const totalLessons = getCourseLessonIds(normalizeCourseKey(row.course)).length;
    const completedLessons = Math.min(Number(row.completed_lessons), totalLessons);
    const progress = totalLessons ? Math.round(completedLessons / totalLessons * 100) : 0;
    const paid = Number(row.paid_amount);
    const total = Number(row.total_fee);
    const paymentStatus = paid >= total && total > 0 ? "Paid" : paid > 0 ? "Partially paid" : "Pending";
    return [
      row.id,row.full_name,row.email,row.mobile,row.course,
      new Date(row.created_at).toISOString().slice(0,10),row.total_fee,row.paid_amount,row.due_amount,
      paymentStatus,row.registration_status === "pending" ? "Pending approval" : row.active ? "Enabled" : "Disabled",
      `${progress}% (${completedLessons}/${totalLessons})`
    ];
  });
  const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(escape).join(",")).join("\r\n");
  await audit(req, "students.export", "users", null, { search: search || null });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="cpcc-students.csv"');
  res.send(csv);
}

async function ensureStaffSalaryPeriods(staffId, db = pool) {
  await db.query(
    `WITH target AS (
       SELECT u.id,COALESCE(u.staff_joining_date,u.created_at::date) AS start_date,u.monthly_salary,
              (SELECT MAX(p.period_month) FROM staff_salary_periods p WHERE p.staff_id=u.id) AS last_period
       FROM users u
       WHERE u.id=$1 AND u.role='teacher' AND u.active=true
     ),
     periods AS (
       SELECT target.id,series.period_month::date AS period_month,
              COALESCE(
                (SELECT previous.salary_amount FROM staff_salary_periods previous
                 WHERE previous.staff_id=target.id AND previous.period_month<series.period_month::date
                 ORDER BY previous.period_month DESC LIMIT 1),
                target.monthly_salary
              ) AS salary_amount
       FROM target
       CROSS JOIN LATERAL generate_series(
         COALESCE(target.last_period+INTERVAL '1 month',date_trunc('month',target.start_date)),
         date_trunc('month',CURRENT_DATE),
         INTERVAL '1 month'
       ) AS series(period_month)
     )
     INSERT INTO staff_salary_periods (staff_id,period_month,salary_amount)
     SELECT id,period_month,salary_amount FROM periods
     ON CONFLICT (staff_id,period_month) DO NOTHING`,
    [staffId]
  );
}

async function ensureAllStaffSalaryPeriods() {
  const staff = await pool.query("SELECT id FROM users WHERE role='teacher' AND active=true");
  for (const employee of staff.rows) {
    await ensureStaffSalaryPeriods(employee.id);
  }
}

const studentActivitySections = new Set([
  "home", "courses", "free_material", "live_classes", "results",
  "payments", "history", "about", "learning", "account"
]);

async function createStudentActivitySession(studentId, eventType = "login", eventLabel = "Student login") {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "INSERT INTO student_activity_sessions (student_id) VALUES ($1) RETURNING id",
      [studentId]
    );
    const sessionId = result.rows[0].id;
    await client.query(
      `INSERT INTO student_activity_events (session_id,event_type,section,event_label)
       VALUES ($1,$2,'account',$3)`,
      [sessionId,eventType,eventLabel]
    );
    await client.query("COMMIT");
    return String(sessionId);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function ensureStudentActivitySession(req) {
  if (req.session.studentActivitySessionId) return String(req.session.studentActivitySessionId);
  const sessionId = await createStudentActivitySession(
    req.session.user.id,
    "activity_started",
    "Activity tracking started for this login"
  );
  req.session.studentActivitySessionId = sessionId;
  return sessionId;
}

async function endStudentActivitySession(studentId, sessionId) {
  if (!sessionId) return;
  await pool.query(
    `WITH closed AS (
       UPDATE student_activity_sessions
       SET duration_seconds=duration_seconds+CASE
             WHEN is_visible THEN LEAST(90,GREATEST(0,EXTRACT(EPOCH FROM (NOW()-last_seen_at))::int))
             ELSE 0
           END,
           last_seen_at=NOW(),logout_at=NOW(),is_visible=false
       WHERE id=$1 AND student_id=$2 AND logout_at IS NULL
       RETURNING id
     )
     INSERT INTO student_activity_events (session_id,event_type,section,event_label)
     SELECT id,'logout','account','Student logout' FROM closed`,
    [sessionId,studentId]
  );
}

function activityDurationAt(lastSeenAt, isVisible) {
  if (!isVisible) return 0;
  const elapsed = Math.floor((Date.now() - new Date(lastSeenAt).getTime()) / 1000);
  return Math.min(90, Math.max(0, Number.isFinite(elapsed) ? elapsed : 0));
}

async function getStudentActivity(studentId, currentSessionId = null) {
  const [sessionsResult, eventsResult, summaryResult, clickCountResult] = await Promise.all([
    pool.query(
      `SELECT id,login_at,logout_at,last_seen_at,is_visible,duration_seconds,
              CASE
                WHEN logout_at IS NOT NULL THEN 'logged_out'
                WHEN id=$2 THEN 'current'
                WHEN last_seen_at>NOW()-INTERVAL '90 seconds' THEN 'active_elsewhere'
                ELSE 'interrupted'
              END AS session_status
       FROM student_activity_sessions
       WHERE student_id=$1
       ORDER BY login_at DESC
       LIMIT 50`,
      [studentId,currentSessionId]
    ),
    pool.query(
      `SELECT e.id,e.event_type,e.section,e.event_label,e.created_at,s.id AS session_id
       FROM student_activity_events e
       JOIN student_activity_sessions s ON s.id=e.session_id
       WHERE s.student_id=$1
       ORDER BY e.created_at DESC,e.id DESC
       LIMIT 150`,
      [studentId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS session_count,
              COALESCE(SUM(duration_seconds),0)::int+
                COALESCE(MAX(CASE
                  WHEN id=$2 AND logout_at IS NULL AND is_visible
                  THEN LEAST(90,GREATEST(0,EXTRACT(EPOCH FROM (NOW()-last_seen_at))::int))
                  ELSE 0
                END),0) AS active_seconds
       FROM student_activity_sessions
       WHERE student_id=$1`,
      [studentId,currentSessionId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS count
       FROM student_activity_events e
       JOIN student_activity_sessions s ON s.id=e.session_id
       WHERE s.student_id=$1 AND e.event_type='click'`,
      [studentId]
    )
  ]);
  const sessions = sessionsResult.rows.map(session => {
    const durationSeconds = Number(session.duration_seconds || 0) +
      (String(session.id) === String(currentSessionId) && !session.logout_at
        ? activityDurationAt(session.last_seen_at,session.is_visible)
        : 0);
    return { ...session,duration_seconds: durationSeconds };
  });
  return {
    summary: {
      sessions: summaryResult.rows[0].session_count,
      activeSeconds: summaryResult.rows[0].active_seconds,
      clicks: clickCountResult.rows[0].count
    },
    sessions,
    events: eventsResult.rows
  };
}

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: "Database unavailable" });
  }
});

app.get("/api/setup/status", async (req, res) => {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE role = 'owner'"
  );
  res.json({ setupRequired: result.rows[0].count === 0 });
});

app.post("/api/setup/owner", authLimiter, async (req, res) => {
  const { fullName, username, email, mobile, password } = req.body;
  if (!fullName?.trim() || !username?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: "Full name, username, email and password are required" });
  }
  if (password.length < 10) {
    return res.status(400).json({ error: "Password must be at least 10 characters" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const exists = await client.query("SELECT id FROM users WHERE role = 'owner' LIMIT 1");
    if (exists.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Owner account already exists" });
    }
    const hash = await bcrypt.hash(password, 12);
    const result = await client.query(
      `INSERT INTO users (role, username, full_name, email, mobile, password_hash, email_verified)
       VALUES ('owner',$1,$2,$3,$4,$5,true) RETURNING *`,
      [username.trim().toLowerCase(), fullName.trim(), email.trim().toLowerCase(), mobile?.trim() || null, hash]
    );
    await client.query("COMMIT");
    await audit({ session: { user: { id: result.rows[0].id } }, ip: req.ip }, "owner.setup", "user", result.rows[0].id);
    req.session.user = { id: result.rows[0].id, role: "owner", name: result.rows[0].full_name };
    res.status(201).json({ user: await publicUser(result.rows[0]) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ error: "Username, email or mobile already exists" });
    console.error(error);
    res.status(500).json({ error: "Unable to create owner account" });
  } finally {
    client.release();
  }
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
  const identifier = (req.body.identifier || "").trim().toLowerCase();
  const password = req.body.password || "";
  if (!identifier || !password) return res.status(400).json({ error: "Enter username/email/mobile and password" });

  const result = await pool.query(
    `SELECT * FROM users
     WHERE active = true AND role IN ('owner','teacher')
       AND (LOWER(username)=$1 OR LOWER(email)=$1 OR mobile=$1)
     LIMIT 1`,
    [identifier]
  );
  if (!result.rowCount) return res.status(401).json({ error: "Invalid login details" });

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: "Invalid login details" });

  req.session.user = { id: user.id, role: user.role, name: user.full_name };
  await audit(req, "auth.login", "user", user.id);
  res.json({ user: await publicUser(user) });
});

app.post("/api/auth/student-login", authLimiter, async (req, res) => {
  const identifier = typeof req.body.identifier === "string"
    ? req.body.identifier.trim().toLowerCase()
    : typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const mobileIdentifier = identifier.replace(/\D/g, "");
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!identifier || !password) return res.status(400).json({ error: "Enter your username, email or mobile and password" });

  const result = await pool.query(
    `SELECT * FROM users
     WHERE role='student' AND active=true AND registration_status='approved'
       AND (LOWER(username)=$1 OR LOWER(email)=$1 OR ($2 <> '' AND mobile=$2))
     LIMIT 1`,
    [identifier, mobileIdentifier]
  );
  if (!result.rowCount || !(await bcrypt.compare(password, result.rows[0].password_hash))) {
    return res.status(401).json({ error: "Username or password is incorrect, or the account is inactive or awaiting admin approval." });
  }

  const user = result.rows[0];
  let activitySessionId;
  try {
    activitySessionId = await createStudentActivitySession(user.id);
  } catch (error) {
    console.error("Could not start student activity history:", error);
    return res.status(503).json({ error: "Could not start your login history. Please try again." });
  }
  req.session.user = { id: user.id, role: user.role, name: user.full_name };
  req.session.studentActivitySessionId = activitySessionId;
  try {
    await audit(req, "auth.login", "user", user.id);
  } catch (error) {
    console.error("Student signed in but login audit failed:", error);
  }
  res.json({ user: await publicUser(user) });
});

app.post("/api/auth/logout", async (req, res) => {
  if (req.session.user?.role === "student") {
    try {
      const sessionId = await ensureStudentActivitySession(req);
      await endStudentActivitySession(req.session.user.id,sessionId);
    } catch (error) {
      console.error("Could not close student activity history:", error);
      return res.status(500).json({ error: "Could not save your logout history. Please try again." });
    }
  }
  req.session.destroy(error => {
    if (error) return res.status(500).json({ error: "Could not end the login session" });
    res.clearCookie("cpcc.sid");
    res.json({ ok: true });
  });
});

app.get("/api/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

app.get("/api/student/dashboard", requireRole("student"), async (req, res) => {
  const studentId = req.session.user.id;
  const studentResult = await pool.query(
    `SELECT id,username,first_name,last_name,full_name,email,mobile,gender,
            TO_CHAR(date_of_birth,'YYYY-MM-DD') AS date_of_birth,course,city,created_at
     FROM users WHERE id=$1 AND role='student' AND active=true AND registration_status='approved'`,
    [studentId]
  );
  if (!studentResult.rowCount) return res.status(401).json({ error: "Student account is inactive. Please contact CPCC." });
  const [paymentResult, progress] = await Promise.all([
    pool.query(
      `SELECT id,amount,payment_method,receipt_number,note,status,paid_at,created_at
       FROM payments WHERE student_id=$1 ORDER BY paid_at DESC,id DESC`,
      [studentId]
    ),
    getCourseProgress(studentId, studentResult.rows[0].course)
  ]);
  const feesResult = await pool.query(
    `SELECT COALESCE(fp.total_fee,0) AS total_fee,COALESCE(fp.discount,0) AS discount,
            COALESCE(SUM(p.amount) FILTER (WHERE p.status='confirmed'),0) AS paid_amount
     FROM users u
     LEFT JOIN fee_plans fp ON fp.student_id=u.id
     LEFT JOIN payments p ON p.student_id=u.id
     WHERE u.id=$1
     GROUP BY fp.total_fee,fp.discount`,
    [studentId]
  );
  const fees = feesResult.rows[0];
  const totalFee = Math.max(0, Number(fees.total_fee) - Number(fees.discount));
  const paidAmount = Number(fees.paid_amount);
  res.json({
    student: studentResult.rows[0],
    fees: {
      totalFee,
      paidAmount,
      dueAmount: Math.max(totalFee - paidAmount, 0),
      status: totalFee > 0 && paidAmount >= totalFee ? "Paid" : paidAmount > 0 ? "Partially paid" : "Pending"
    },
    payments: paymentResult.rows,
    progress
  });
});

app.post("/api/student/lessons/complete", requireRole("student"), async (req, res) => {
  const courseKey = typeof req.body.courseKey === "string" ? req.body.courseKey.trim() : "";
  const lessonKey = typeof req.body.lessonKey === "string" ? req.body.lessonKey.trim() : "";
  const enrolled = await pool.query(
    "SELECT course FROM users WHERE id=$1 AND role='student' AND active=true AND registration_status='approved'",
    [req.session.user.id]
  );
  if (!enrolled.rowCount) return res.status(401).json({ error: "Student account is inactive. Please contact CPCC." });
  const enrolledCourseKey = normalizeCourseKey(enrolled.rows[0].course);
  if (!courseKey || courseKey !== enrolledCourseKey || !getCourseLessonIds(courseKey).includes(lessonKey)) {
    return res.status(400).json({ error: "Choose a lesson in your enrolled course" });
  }
  await pool.query(
    `INSERT INTO student_lesson_completions (student_id,course_key,lesson_key)
     VALUES ($1,$2,$3) ON CONFLICT (student_id,course_key,lesson_key) DO NOTHING`,
    [req.session.user.id, courseKey, lessonKey]
  );
  const progress = await getCourseProgress(req.session.user.id, enrolled.rows[0].course);
  res.json({ progress });
});

app.post("/api/student/lessons/progress", requireRole("student"), async (req, res) => {
  const courseKey = typeof req.body.courseKey === "string" ? req.body.courseKey.trim() : "";
  const lessonKey = typeof req.body.lessonKey === "string" ? req.body.lessonKey.trim() : "";
  const positionSeconds = Number(req.body.positionSeconds);
  if (!Number.isInteger(positionSeconds) || positionSeconds < 0 || positionSeconds > 86400) {
    return res.status(400).json({ error: "Lesson position must be a valid time in seconds" });
  }
  const enrolled = await pool.query(
    "SELECT course FROM users WHERE id=$1 AND role='student' AND active=true AND registration_status='approved'",
    [req.session.user.id]
  );
  if (!enrolled.rowCount) return res.status(401).json({ error: "Student account is inactive. Please contact CPCC." });
  const enrolledCourseKey = normalizeCourseKey(enrolled.rows[0].course);
  if (!courseKey || courseKey !== enrolledCourseKey || !getCourseLessonIds(courseKey).includes(lessonKey)) {
    return res.status(400).json({ error: "Choose a lesson in your enrolled course" });
  }
  await pool.query(
    `INSERT INTO student_course_progress
       (student_id,course_key,last_lesson_key,position_seconds,updated_at)
     VALUES ($1,$2,$3,$4,NOW())
     ON CONFLICT (student_id,course_key) DO UPDATE SET
       last_lesson_key=EXCLUDED.last_lesson_key,
       position_seconds=EXCLUDED.position_seconds,
       updated_at=NOW()`,
    [req.session.user.id, courseKey, lessonKey, positionSeconds]
  );
  res.json({ ok: true });
});

app.get("/api/student/activity", requireRole("student"), async (req, res) => {
  try {
    const sessionId = await ensureStudentActivitySession(req);
    res.json(await getStudentActivity(req.session.user.id,sessionId));
  } catch (error) {
    console.error("Could not load student activity history:", error);
    res.status(500).json({ error: "Could not load activity history" });
  }
});

app.post("/api/student/activity/heartbeat", requireRole("student"), async (req, res) => {
  if (typeof req.body.visible !== "boolean") {
    return res.status(400).json({ error: "Activity visibility must be true or false" });
  }
  try {
    const sessionId = await ensureStudentActivitySession(req);
    const result = await pool.query(
      `UPDATE student_activity_sessions
       SET duration_seconds=duration_seconds+CASE
             WHEN is_visible THEN LEAST(90,GREATEST(0,EXTRACT(EPOCH FROM (NOW()-last_seen_at))::int))
             ELSE 0
           END,
           last_seen_at=NOW(),is_visible=$3
       WHERE id=$1 AND student_id=$2 AND logout_at IS NULL
       RETURNING id`,
      [sessionId,req.session.user.id,req.body.visible]
    );
    if (!result.rowCount) return res.status(409).json({ error: "Activity session has ended. Log in again to continue." });
    res.json({ ok: true });
  } catch (error) {
    console.error("Could not update student activity duration:", error);
    res.status(500).json({ error: "Could not update activity duration" });
  }
});

app.post("/api/student/activity/events", requireRole("student"), async (req, res) => {
  const section = typeof req.body.section === "string" ? req.body.section : "";
  const eventLabel = typeof req.body.label === "string"
    ? req.body.label.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,160)
    : "";
  if (!studentActivitySections.has(section) || !eventLabel) {
    return res.status(400).json({ error: "Choose a valid activity and dashboard section" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const sessionId = await ensureStudentActivitySession(req);
    const active = await client.query(
      `UPDATE student_activity_sessions
       SET duration_seconds=duration_seconds+CASE
             WHEN is_visible THEN LEAST(90,GREATEST(0,EXTRACT(EPOCH FROM (NOW()-last_seen_at))::int))
             ELSE 0
           END,
           last_seen_at=NOW(),is_visible=true
       WHERE id=$1 AND student_id=$2 AND logout_at IS NULL
       RETURNING id`,
      [sessionId,req.session.user.id]
    );
    if (!active.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Activity session has ended. Log in again to continue." });
    }
    const result = await client.query(
      `INSERT INTO student_activity_events (session_id,event_type,section,event_label)
       VALUES ($1,'click',$2,$3) RETURNING id`,
      [sessionId,section,eventLabel]
    );
    await client.query("COMMIT");
    res.status(201).json({ ok: true,id: result.rows[0].id });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Could not save student activity event:", error);
    res.status(500).json({ error: "Could not save activity" });
  } finally {
    client.release();
  }
});

app.get("/api/admin/students/:id/activity", requireRole("owner"), async (req, res) => {
  const studentId = Number(req.params.id);
  if (!Number.isInteger(studentId) || studentId < 1) return res.status(400).json({ error: "Invalid student ID" });
  const student = await pool.query(
    "SELECT id FROM users WHERE id=$1 AND role='student'",
    [studentId]
  );
  if (!student.rowCount) return res.status(404).json({ error: "Student not found" });
  await audit(req,"student.activity.view","user",studentId);
  res.json(await getStudentActivity(studentId));
});

app.post("/api/students/register", authLimiter, async (req, res) => {
  const firstName = typeof req.body.firstName === "string" ? req.body.firstName.trim() : "";
  const lastName = typeof req.body.lastName === "string" ? req.body.lastName.trim() : "";
  const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const mobileDigits = typeof req.body.mobile === "string" ? req.body.mobile.replace(/\D/g, "") : "";
  const mobile = mobileDigits || null;
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const gender = typeof req.body.gender === "string" ? req.body.gender.trim() : "";
  const dob = typeof req.body.dob === "string" ? req.body.dob : "";
  const course = typeof req.body.course === "string" ? req.body.course.trim() : "";
  const city = typeof req.body.city === "string" ? req.body.city.trim() : "";
  const validDob = !dob || (
    /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
    !Number.isNaN(new Date(`${dob}T00:00:00Z`).getTime()) &&
    new Date(`${dob}T00:00:00Z`).toISOString().slice(0,10) === dob
  );
  if (!firstName || !lastName || !username || !email || !password) {
    return res.status(400).json({ error: "First name, last name, username, email and password are required" });
  }
  if (firstName.length > 100 || lastName.length > 100 || course.length > 100 || city.length > 100) {
    return res.status(400).json({ error: "Please shorten one or more profile fields and try again" });
  }
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    return res.status(400).json({ error: "Username must be 3-30 characters using letters, numbers, dot, underscore or hyphen" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    return res.status(400).json({ error: "Enter a valid email address" });
  }
  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
    return res.status(400).json({ error: "Enter a valid 10-digit mobile number or leave it blank" });
  }
  if (password.length < 10) return res.status(400).json({ error: "Password must be at least 10 characters" });
  if (gender && !["Male","Female","Other"].includes(gender)) {
    return res.status(400).json({ error: "Select a valid gender or leave it blank" });
  }
  if (!validDob) return res.status(400).json({ error: "Enter a valid date of birth" });

  const client = await pool.connect();
  let student;
  try {
    await client.query("BEGIN");
    const duplicate = await client.query(
      `SELECT CASE
         WHEN LOWER(username)=$1 THEN 'Username'
         WHEN LOWER(email)=$2 THEN 'Email'
         ELSE 'Mobile number'
       END AS field
       FROM users
       WHERE LOWER(username)=$1 OR LOWER(email)=$2 OR ($3::text IS NOT NULL AND mobile=$3)
       LIMIT 1`,
      [username,email,mobile]
    );
    if (duplicate.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: `${duplicate.rows[0].field} is already registered` });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const fullName = `${firstName} ${lastName}`;
    student = await client.query(
      `INSERT INTO users
         (role,username,first_name,last_name,full_name,email,mobile,password_hash,gender,date_of_birth,
          course,city,active,registration_status)
       VALUES ('student',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,false,'pending')
       RETURNING id`,
      [username,firstName,lastName,fullName,email,mobile,passwordHash,gender||null,dob||null,course||null,city||null]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23505") return res.status(409).json({ error: "Username, email or mobile is already registered" });
    console.error("Unable to create public student registration:", error);
    return res.status(500).json({ error: "Unable to submit registration. Please try again." });
  } finally {
    client.release();
  }
  try {
    await audit(req,"student.registration_requested","user",student.rows[0].id,{ registrationStatus:"pending" });
  } catch (error) {
    console.error("Student registration saved but audit logging failed:", error);
  }
  res.status(201).json({
    message: "Registration submitted. Your LMS login will be available after CPCC approves your account."
  });
});

app.get("/api/admin/dashboard", requireRole("owner", "teacher"), async (req, res) => {
  const [summary, registrations, recentPayments, progressRows] = await Promise.all([
    pool.query(
      `SELECT (SELECT COUNT(*)::int FROM users WHERE role='student') AS total_students,
              (SELECT COUNT(DISTINCT NULLIF(BTRIM(course),''))::int FROM users WHERE role='student') AS total_courses,
              (SELECT COUNT(*)::int FROM users WHERE role='teacher' AND active=true) AS total_instructors,
              (SELECT COUNT(*)::int FROM users WHERE role='student' AND registration_status='pending') AS pending_students,
              (SELECT COALESCE(SUM(total_fee-discount),0) FROM fee_plans) AS total_fees`
    ),
    pool.query(
      `SELECT id,full_name,email,mobile,course,created_at
       FROM users WHERE role='student' ORDER BY created_at DESC LIMIT 6`
    ),
    pool.query(
      `SELECT p.id,p.amount,p.payment_method,p.receipt_number,p.status,p.paid_at,
              u.full_name AS student_name
       FROM payments p JOIN users u ON u.id=p.student_id
       ORDER BY p.created_at DESC,p.id DESC LIMIT 6`
    ),
    pool.query(
      `SELECT u.id,u.course,COUNT(lc.id)::int AS completed_lessons
       FROM users u LEFT JOIN student_lesson_completions lc ON lc.student_id=u.id
         AND lc.course_key=LOWER(TRIM(BOTH '-' FROM REGEXP_REPLACE(BTRIM(u.course), '[^a-zA-Z0-9]+', '-', 'g')))
       WHERE u.role='student' AND NULLIF(BTRIM(u.course),'') IS NOT NULL
       GROUP BY u.id,u.course
       ORDER BY u.course,u.id`
    )
  ]);
  const money = await pool.query(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE status='confirmed'),0) AS paid_amount
     FROM payments`
  );
  const values = summary.rows[0];
  const paidAmount = Number(money.rows[0].paid_amount);
  const totalFees = Number(values.total_fees);
  res.json({
    stats: {
      totalStudents: values.total_students,
      totalCourses: values.total_courses,
      totalInstructors: values.total_instructors,
      pendingStudents: values.pending_students,
      totalRevenue: paidAmount,
      totalFees,
      paidAmount,
      dueAmount: Math.max(totalFees - paidAmount, 0)
    },
    recentRegistrations: registrations.rows,
    recentPayments: recentPayments.rows,
    courseProgress: progressRows.rows.map(row => ({
      ...row,
      total_lessons: getCourseLessonIds(normalizeCourseKey(row.course)).length
    }))
  });
});

app.post("/api/admin/students", requireRole("owner", "teacher"), async (req, res) => {
  const {
    firstName, lastName, username, email, mobile, password,
    gender, dob, course, city, totalFee, discount
  } = req.body;
  const normalizedFirstName = typeof firstName === "string" ? firstName.trim() : "";
  const normalizedLastName = typeof lastName === "string" ? lastName.trim() : "";
  const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
  const normalizedEmail = typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;
  const normalizedMobile = typeof mobile === "string" && mobile.trim() ? mobile.replace(/\D/g, "") : null;
  const fee = Number(totalFee ?? 0);
  const studentDiscount = Number(discount ?? 0);

  if (!normalizedFirstName || !normalizedUsername || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Student name, username and password are required" });
  }
  if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
    return res.status(400).json({ error: "Username must be 3-30 characters using letters, numbers, dot, underscore or hyphen" });
  }
  if (password.length < 10) return res.status(400).json({ error: "Student password must be at least 10 characters" });
  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: "Enter a valid email address or leave it blank" });
  }
  if (normalizedMobile && !/^[6-9]\d{9}$/.test(normalizedMobile)) {
    return res.status(400).json({ error: "Enter a valid 10-digit mobile number or leave it blank" });
  }
  if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(studentDiscount) || studentDiscount < 0 || studentDiscount > fee) {
    return res.status(400).json({ error: "Fee and discount must be valid amounts, and discount cannot exceed the fee" });
  }

  const client = await pool.connect();
  let student;
  try {
    await client.query("BEGIN");
    const duplicate = await client.query(
      `SELECT CASE
         WHEN LOWER(username)=$1 THEN 'Username'
         WHEN $2::text IS NOT NULL AND LOWER(email)=$2 THEN 'Email'
         ELSE 'Mobile number'
       END AS field
       FROM users
       WHERE LOWER(username)=$1
          OR ($2::text IS NOT NULL AND LOWER(email)=$2)
          OR ($3::text IS NOT NULL AND mobile=$3)
       LIMIT 1`,
      [normalizedUsername, normalizedEmail, normalizedMobile]
    );
    if (duplicate.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: `${duplicate.rows[0].field} already in use. Enter a unique value.` });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const fullName = `${normalizedFirstName} ${normalizedLastName}`.trim();
    student = await client.query(
      `INSERT INTO users
       (role,username,first_name,last_name,full_name,email,mobile,password_hash,gender,date_of_birth,course,city)
       VALUES ('student',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [normalizedUsername, normalizedFirstName, normalizedLastName, fullName, normalizedEmail, normalizedMobile,
       passwordHash, gender || null, dob || null, course || null, city || null]
    );
    await client.query(
      `INSERT INTO fee_plans (student_id,total_fee,discount,updated_by)
       VALUES ($1,$2,$3,$4)`,
      [student.rows[0].id, fee, studentDiscount, req.session.user.id]
    );
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Student creation rollback failed:", rollbackError);
    }
    if (error.code === "23505") return res.status(409).json({ error: "Username, email or mobile already exists" });
    console.error(error);
    return res.status(500).json({ error: "Unable to create student account" });
  } finally {
    client.release();
  }

  try {
    await audit(req, "student.create", "user", student.rows[0].id);
  } catch (error) {
    console.error("Student created but creation audit failed:", error);
  }
  res.status(201).json({ user: await publicUser(student.rows[0]) });
});

app.get("/api/admin/students", requireRole("owner", "teacher"), async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const params = [];
  let where = "WHERE u.role = 'student'";
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (u.full_name ILIKE $1 OR u.email ILIKE $1 OR u.mobile ILIKE $1 OR u.course ILIKE $1)`;
  }
  const result = await pool.query(
    `SELECT u.id,u.username,u.first_name,u.last_name,u.full_name,u.email,u.mobile,u.gender,
            u.date_of_birth,u.course,u.city,u.active,u.registration_status,u.created_at,
            COALESCE(fp.total_fee,0) AS total_fee, COALESCE(fp.discount,0) AS discount,
            COALESCE(paid.paid_amount,0) AS paid_amount,
            GREATEST(COALESCE(fp.total_fee,0)-COALESCE(fp.discount,0)-COALESCE(paid.paid_amount,0),0) AS due_amount
     FROM users u
     LEFT JOIN fee_plans fp ON fp.student_id=u.id
     LEFT JOIN (
       SELECT student_id,SUM(amount) FILTER (WHERE status='confirmed') AS paid_amount FROM payments GROUP BY student_id
     ) paid ON paid.student_id=u.id
     ${where}
     ORDER BY u.created_at DESC`,
    params
  );
  await audit(req, "students.view", "users", null, { search: search || null });
  res.json({ students: result.rows });
});

app.get("/api/admin/students/export", requireRole("owner", "teacher"), exportStudentCsv);

app.get("/api/admin/students/:id", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid student ID" });
  const student = await pool.query(
    `SELECT u.id,u.role,u.username,u.first_name,u.last_name,u.full_name,u.email,u.mobile,u.gender,
            u.date_of_birth,u.course,u.city,u.active,u.registration_status,u.created_at,
            COALESCE(fp.total_fee,0) AS total_fee, COALESCE(fp.discount,0) AS discount,
            COALESCE(paid.paid_amount,0) AS paid_amount,
            GREATEST(COALESCE(fp.total_fee,0)-COALESCE(fp.discount,0)-COALESCE(paid.paid_amount,0),0) AS due_amount
     FROM users u
     LEFT JOIN fee_plans fp ON fp.student_id=u.id
     LEFT JOIN (SELECT student_id,SUM(amount) FILTER (WHERE status='confirmed') AS paid_amount FROM payments GROUP BY student_id) paid ON paid.student_id=u.id
     WHERE u.id=$1 AND u.role='student'`, [id]
  );
  if (!student.rowCount) return res.status(404).json({ error: "Student not found" });
  const payments = await pool.query(
    `SELECT p.*, recorder.full_name AS recorded_by_name
     FROM payments p LEFT JOIN users recorder ON recorder.id=p.recorded_by
     WHERE p.student_id=$1 ORDER BY p.paid_at DESC`, [id]
  );
  res.json({ student: student.rows[0], payments: payments.rows });
});

app.put("/api/admin/students/:id", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  const { firstName, lastName, username, email, mobile, password, gender, dob, course, city, totalFee, discount, active } = req.body;
  const normalizedFirstName = typeof firstName === "string" ? firstName.trim() : "";
  const normalizedLastName = typeof lastName === "string" ? lastName.trim() : "";
  const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
  const normalizedEmail = typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;
  const normalizedMobile = typeof mobile === "string" && mobile.trim() ? mobile.replace(/\D/g, "") : null;
  const fee = Number(totalFee ?? 0);
  const studentDiscount = Number(discount ?? 0);

  if (!normalizedFirstName || !normalizedUsername) {
    return res.status(400).json({ error: "Student name and username are required" });
  }
  if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
    return res.status(400).json({ error: "Username must be 3-30 characters using letters, numbers, dot, underscore or hyphen" });
  }
  if (password && (typeof password !== "string" || password.length < 10)) {
    return res.status(400).json({ error: "A new student password must be at least 10 characters" });
  }
  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: "Enter a valid email address or leave it blank" });
  }
  if (normalizedMobile && !/^[6-9]\d{9}$/.test(normalizedMobile)) {
    return res.status(400).json({ error: "Enter a valid 10-digit mobile number or leave it blank" });
  }
  if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(studentDiscount) || studentDiscount < 0 || studentDiscount > fee) {
    return res.status(400).json({ error: "Fee and discount must be valid amounts, and discount cannot exceed the fee" });
  }

  const passwordHash = password ? await bcrypt.hash(password, 12) : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const fullName = `${normalizedFirstName} ${normalizedLastName}`.trim();
    const student = await client.query(
      `UPDATE users SET username=$1,first_name=$2,last_name=$3,full_name=$4,email=$5,mobile=$6,
       gender=$7,date_of_birth=$8,course=$9,city=$10,active=$11,
       registration_status=CASE WHEN $11 THEN 'approved' ELSE registration_status END,
       password_hash=COALESCE($12,password_hash),updated_at=NOW()
       WHERE id=$13 AND role='student' RETURNING id,role,username,first_name,last_name,full_name,email,mobile,gender,date_of_birth,course,city,active,created_at`,
      [normalizedUsername, normalizedFirstName, normalizedLastName, fullName, normalizedEmail, normalizedMobile,
       gender || null, dob || null, course || null, city || null, active !== false, passwordHash, id]
    );
    if (!student.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Student not found" });
    }
    await client.query(
      `INSERT INTO fee_plans (student_id,total_fee,discount,updated_by)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (student_id) DO UPDATE SET
       total_fee=EXCLUDED.total_fee,discount=EXCLUDED.discount,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,
      [id, fee, studentDiscount, req.session.user.id]
    );
    if (active === false) {
      await client.query(`DELETE FROM "session" WHERE sess->'user'->>'id'=$1::text`, [id]);
    }
    await client.query("COMMIT");
    try {
      await audit(req, passwordHash ? "student.update_and_password_reset" : "student.update", "user", id);
    } catch (error) {
      console.error("Student updated but update audit failed:", error);
    }
    res.json({ student: student.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ error: "Email or mobile is already in use" });
    res.status(500).json({ error: "Unable to update student" });
  } finally {
    client.release();
  }
});

app.delete("/api/admin/students/:id", requireRole("owner"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid student ID" });
  const client = await pool.connect();
  let result;
  try {
    await client.query("BEGIN");
    result = await client.query(
      "UPDATE users SET active=false,updated_at=NOW() WHERE id=$1 AND role='student' RETURNING id",
      [id]
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Student not found" });
    }
    await client.query(`DELETE FROM "session" WHERE sess->'user'->>'id'=$1::text`, [id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Unable to archive student:", error);
    return res.status(500).json({ error: "Unable to archive student" });
  } finally {
    client.release();
  }
  try {
    await audit(req, "student.archive", "user", id);
  } catch (error) {
    console.error("Student archived but archive audit failed:", error);
  }
  res.json({ ok: true, active: false });
});

app.patch("/api/admin/students/:id/status", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid student ID" });
  if (typeof req.body.active !== "boolean") {
    return res.status(400).json({ error: "Choose whether to enable or disable this student's LMS login" });
  }
  const client = await pool.connect();
  let result;
  try {
    await client.query("BEGIN");
    result = await client.query(
      `UPDATE users SET active=$2,
       registration_status=CASE WHEN $2 THEN 'approved' ELSE registration_status END,
       updated_at=NOW()
       WHERE id=$1 AND role='student' RETURNING id,active`,
      [id, req.body.active]
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Student not found" });
    }
    if (!req.body.active) {
      await client.query(`DELETE FROM "session" WHERE sess->'user'->>'id'=$1::text`, [id]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Unable to change student login status:", error);
    return res.status(500).json({ error: "Unable to update student login status" });
  } finally {
    client.release();
  }
  try {
    await audit(req, req.body.active ? "student.login_enabled" : "student.login_disabled", "user", id);
  } catch (error) {
    console.error("Student login status changed but audit logging failed:", error);
  }
  res.json({ ok: true, active: result.rows[0].active });
});

app.post("/api/admin/students/:id/payments", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body.amount);
  const paymentMethod = typeof req.body.paymentMethod === "string" ? req.body.paymentMethod.trim() : "";
  const receipt = typeof req.body.receiptNumber === "string" ? req.body.receiptNumber.trim().slice(0,100) : "";
  const note = typeof req.body.note === "string" ? req.body.note.trim().slice(0,1000) : "";
  const paymentDate = typeof req.body.paymentDate === "string" ? req.body.paymentDate : "";
  const submissionId = typeof req.body.submissionId === "string" ? req.body.submissionId : "";
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paymentDate) &&
    !Number.isNaN(new Date(`${paymentDate}T00:00:00Z`).getTime()) &&
    new Date(`${paymentDate}T00:00:00Z`).toISOString().slice(0,10) === paymentDate;
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid student ID" });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99) {
    return res.status(400).json({ error: "Enter a valid payment amount" });
  }
  if (!["Cash","UPI","Bank Transfer","Cheque","Other"].includes(paymentMethod)) {
    return res.status(400).json({ error: "Select a valid payment method" });
  }
  if (!validDate) return res.status(400).json({ error: "Select a valid payment date" });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    return res.status(400).json({ error: "Payment submission ID is invalid. Refresh and try again." });
  }

  const client = await pool.connect();
  let result;
  try {
    await client.query("BEGIN");
    const student = await client.query(
      "SELECT id FROM users WHERE id=$1 AND role='student' FOR UPDATE",
      [id]
    );
    if (!student.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Student not found" });
    }
    if (receipt) {
      const duplicateReference = await client.query(
        "SELECT id FROM payments WHERE student_id=$1 AND LOWER(receipt_number)=LOWER($2) LIMIT 1",
        [id, receipt]
      );
      if (duplicateReference.rowCount) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "That transaction/reference ID is already recorded for this student" });
      }
    }
    result = await client.query(
      `INSERT INTO payments
         (student_id,amount,payment_method,receipt_number,note,status,submission_id,recorded_by,paid_at)
       VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,($8::date::timestamp AT TIME ZONE 'UTC'))
       RETURNING id,student_id,amount,payment_method,receipt_number,note,status,submission_id,recorded_by,paid_at,created_at`,
      [id, amount, paymentMethod, receipt || null, note || null, submissionId, req.session.user.id, paymentDate]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23505") {
      const existing = await pool.query(
        "SELECT id,student_id,amount,payment_method,receipt_number,note,status,submission_id,recorded_by,paid_at,created_at FROM payments WHERE submission_id=$1",
        [submissionId]
      );
      if (existing.rowCount && Number(existing.rows[0].student_id) === id) {
        return res.json({ payment: existing.rows[0], duplicate: true });
      }
      return res.status(409).json({ error: "This payment submission has already been used" });
    }
    console.error("Unable to record student payment:", error);
    return res.status(500).json({ error: "Unable to record payment" });
  } finally {
    client.release();
  }
  try {
    await audit(req, "payment.add", "payment", result.rows[0].id, { studentId: id, amount });
  } catch (error) {
    console.error("Payment recorded but payment audit failed:", error);
  }
  res.status(201).json({ payment: result.rows[0] });
});

app.patch("/api/admin/payments/:id/confirm", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid payment ID" });
  const result = await pool.query(
    `UPDATE payments SET status='confirmed'
     WHERE id=$1 AND status='pending'
     RETURNING id,student_id,amount,status,paid_at`,
    [id]
  );
  if (!result.rowCount) {
    const existing = await pool.query("SELECT id,status FROM payments WHERE id=$1", [id]);
    if (!existing.rowCount) return res.status(404).json({ error: "Payment not found" });
    if (existing.rows[0].status !== "confirmed") return res.status(409).json({ error: "Payment cannot be confirmed" });
    return res.json({ payment: existing.rows[0] });
  }
  try {
    await audit(req, "payment.confirm", "payment", id, { studentId: result.rows[0].student_id });
  } catch (error) {
    console.error("Payment confirmed but confirmation audit failed:", error);
  }
  res.json({ payment: result.rows[0] });
});

app.get("/api/study-materials", async (req, res) => {
  const result = await pool.query(
    `SELECT id,title,category,description,resource_url AS "url",
            resource_type AS "resourceType",source_name AS "sourceName"
     FROM study_materials WHERE active=true ORDER BY category,title,id`
  );
  res.json({ materials: result.rows });
});

app.get("/api/admin/study-materials", requireRole("owner", "teacher"), async (req, res) => {
  const result = await pool.query(
    `SELECT id,title,category,description,resource_url AS "resourceUrl",
            resource_type AS "resourceType",source_name AS "sourceName",active,created_at
     FROM study_materials ORDER BY active DESC,category,title,id`
  );
  res.json({ materials: result.rows });
});

app.post("/api/admin/study-materials", requireRole("owner", "teacher"), async (req, res) => {
  const validated = validateStudyMaterial(req.body);
  if (validated.error) return res.status(400).json({ error: validated.error });
  const { title, category, description, resourceUrl, resourceType, sourceName } = validated.material;
  const result = await pool.query(
    `INSERT INTO study_materials
       (title,category,description,resource_url,resource_type,source_name,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING id,title,category,description,resource_url AS "resourceUrl",
               resource_type AS "resourceType",source_name AS "sourceName",active,created_at`,
    [title, category, description, resourceUrl, resourceType, sourceName, req.session.user.id]
  );
  try {
    await audit(req, "study_material.create", "study_material", result.rows[0].id);
  } catch (error) {
    console.error("Study material created but audit logging failed:", error);
  }
  res.status(201).json({ material: result.rows[0] });
});

app.put("/api/admin/study-materials/:id", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid material ID" });
  const validated = validateStudyMaterial(req.body);
  if (validated.error) return res.status(400).json({ error: validated.error });
  const { title, category, description, resourceUrl, resourceType, sourceName } = validated.material;
  const result = await pool.query(
    `UPDATE study_materials SET title=$2,category=$3,description=$4,resource_url=$5,
       resource_type=$6,source_name=$7,updated_at=NOW()
     WHERE id=$1
     RETURNING id,title,category,description,resource_url AS "resourceUrl",
               resource_type AS "resourceType",source_name AS "sourceName",active,created_at`,
    [id, title, category, description, resourceUrl, resourceType, sourceName]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Study material not found" });
  try {
    await audit(req, "study_material.update", "study_material", id);
  } catch (error) {
    console.error("Study material updated but audit logging failed:", error);
  }
  res.json({ material: result.rows[0] });
});

app.delete("/api/admin/study-materials/:id", requireRole("owner", "teacher"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid material ID" });
  const result = await pool.query(
    "UPDATE study_materials SET active=false,updated_at=NOW() WHERE id=$1 AND active=true RETURNING id",
    [id]
  );
  if (!result.rowCount) return res.status(404).json({ error: "Active study material not found" });
  try {
    await audit(req, "study_material.remove", "study_material", id);
  } catch (error) {
    console.error("Study material removed but audit logging failed:", error);
  }
  res.json({ ok: true });
});

app.get("/api/admin/staff", requireRole("owner"), async (req, res) => {
  await ensureAllStaffSalaryPeriods();
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const status = typeof req.query.status === "string" ? req.query.status : "active";
  if (!["active","archived","all"].includes(status)) {
    return res.status(400).json({ error: "Select active, archived or all staff" });
  }
  const result = await pool.query(
    `WITH payment_totals AS (
       SELECT salary_period_id,SUM(amount) AS paid_amount
       FROM staff_salary_payments GROUP BY salary_period_id
     ),
     salary_totals AS (
       SELECT p.staff_id,
              SUM(p.salary_amount) AS accrued_salary,
              SUM(COALESCE(pay.paid_amount,0)) AS paid_salary,
              SUM(GREATEST(p.salary_amount-COALESCE(pay.paid_amount,0),0)) AS outstanding_balance,
              COALESCE(SUM(p.salary_amount) FILTER (
                WHERE p.period_month=date_trunc('month',CURRENT_DATE)::date
              ),0) AS current_month_salary,
              COALESCE(SUM(COALESCE(pay.paid_amount,0)) FILTER (
                WHERE p.period_month=date_trunc('month',CURRENT_DATE)::date
              ),0) AS current_month_paid
       FROM staff_salary_periods p
       LEFT JOIN payment_totals pay ON pay.salary_period_id=p.id
       GROUP BY p.staff_id
     )
     SELECT u.id,u.full_name,u.username,u.email,u.mobile,u.city,u.staff_designation,
            u.staff_address,TO_CHAR(u.staff_joining_date,'YYYY-MM-DD') AS staff_joining_date,u.monthly_salary,u.active,
            COALESCE(t.accrued_salary,0) AS accrued_salary,
            COALESCE(t.paid_salary,0) AS paid_salary,
            COALESCE(t.outstanding_balance,0) AS outstanding_balance,
            COALESCE(t.current_month_salary,0) AS current_month_salary,
            COALESCE(t.current_month_paid,0) AS current_month_paid
     FROM users u LEFT JOIN salary_totals t ON t.staff_id=u.id
     WHERE u.role='teacher'
       AND ($2='all' OR ($2='active' AND u.active=true) OR ($2='archived' AND u.active=false))
       AND ($1='' OR concat_ws(' ',u.full_name,u.username,u.staff_designation,u.email,u.mobile) ILIKE '%'||$1||'%')
     ORDER BY u.full_name,u.id`,
    [search,status]
  );
  res.json({ staff: result.rows });
});

app.get("/api/admin/staff/:id", requireRole("owner"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid staff account" });
  await ensureStaffSalaryPeriods(id);
  const staffResult = await pool.query(
    `SELECT id,role,full_name,username,email,mobile,gender,
            TO_CHAR(date_of_birth,'YYYY-MM-DD') AS date_of_birth,city,staff_designation,
            staff_address,TO_CHAR(staff_joining_date,'YYYY-MM-DD') AS staff_joining_date,monthly_salary,active,created_at
     FROM users WHERE id=$1 AND role='teacher'`,
    [id]
  );
  if (!staffResult.rowCount) return res.status(404).json({ error: "Staff account not found" });
  const periodsResult = await pool.query(
    `SELECT p.id,TO_CHAR(p.period_month,'YYYY-MM-DD') AS period_month,p.salary_amount,COALESCE(SUM(pay.amount),0) AS paid_amount,
            GREATEST(p.salary_amount-COALESCE(SUM(pay.amount),0),0) AS due_amount
     FROM staff_salary_periods p
     LEFT JOIN staff_salary_payments pay ON pay.salary_period_id=p.id
     WHERE p.staff_id=$1
     GROUP BY p.id
     ORDER BY p.period_month DESC`,
    [id]
  );
  const paymentsResult = await pool.query(
    `SELECT pay.id,TO_CHAR(p.period_month,'YYYY-MM-DD') AS period_month,pay.amount,pay.payment_method,pay.receipt_number,pay.note,
            pay.paid_at,recorder.full_name AS recorded_by_name
     FROM staff_salary_payments pay
     JOIN staff_salary_periods p ON p.id=pay.salary_period_id
     LEFT JOIN users recorder ON recorder.id=pay.recorded_by
     WHERE p.staff_id=$1
     ORDER BY pay.paid_at DESC,pay.id DESC`,
    [id]
  );
  res.json({ staff: staffResult.rows[0], periods: periodsResult.rows, payments: paymentsResult.rows });
});

app.post("/api/admin/staff", requireRole("owner"), async (req, res) => {
  const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
  const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const mobile = typeof req.body.mobile === "string" ? req.body.mobile.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const role = req.body.role;
  const designation = typeof req.body.designation === "string" ? req.body.designation.trim() : "";
  const joiningDate = typeof req.body.joiningDate === "string" ? req.body.joiningDate : "";
  const address = typeof req.body.address === "string" ? req.body.address.trim() : "";
  const city = typeof req.body.city === "string" ? req.body.city.trim() : "";
  const gender = typeof req.body.gender === "string" ? req.body.gender : "";
  const dob = typeof req.body.dob === "string" ? req.body.dob : "";
  const monthlySalary = Number(req.body.monthlySalary);
  if (!fullName || !/^[a-z0-9._-]{3,30}$/.test(username) || !["teacher", "owner"].includes(role)) {
    return res.status(400).json({ error: "Enter a name, a valid username and account type" });
  }
  if (password.length < 10) return res.status(400).json({ error: "Password must be at least 10 characters" });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address" });
  if (role === "owner" && !email) return res.status(400).json({ error: "Owner accounts require an email address" });
  if (mobile && !/^\+?[0-9]{7,15}$/.test(mobile)) return res.status(400).json({ error: "Enter a valid mobile number" });
  if (!Number.isFinite(monthlySalary) || monthlySalary < 0 || monthlySalary > 9999999999.99) {
    return res.status(400).json({ error: "Enter a valid monthly salary" });
  }
  if (role === "teacher") {
    const joiningDateValue = new Date(`${joiningDate}T00:00:00Z`);
    if (!designation || !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
        Number.isNaN(joiningDateValue.getTime()) || joiningDateValue.toISOString().slice(0, 10) !== joiningDate) {
      return res.status(400).json({ error: "Enter the staff designation and a valid joining date" });
    }
  }
  const hash = await bcrypt.hash(password, 12);
  try {
    const result = await pool.query(
      `INSERT INTO users
         (role,username,full_name,email,mobile,password_hash,email_verified,gender,date_of_birth,city,
          staff_designation,staff_address,staff_joining_date,monthly_salary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id,role,username,full_name,email,mobile,staff_designation,staff_joining_date,monthly_salary`,
      [role,username,fullName,email||null,mobile||null,hash,Boolean(email),gender||null,dob||null,city||null,
        designation||null,address||null,role==="teacher"?joiningDate:null,monthlySalary]
    );
    if (role === "teacher") await ensureStaffSalaryPeriods(result.rows[0].id);
    await audit(req, "staff.create", "user", result.rows[0].id);
    res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Username, email or mobile already exists" });
    console.error("Unable to create staff account:", error);
    res.status(500).json({ error: "Unable to create staff account" });
  }
});

app.put("/api/admin/staff/:id", requireRole("owner"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid staff account" });
  const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
  const username = typeof req.body.username === "string" ? req.body.username.trim().toLowerCase() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const mobile = typeof req.body.mobile === "string" ? req.body.mobile.trim() : "";
  const designation = typeof req.body.designation === "string" ? req.body.designation.trim() : "";
  const joiningDate = typeof req.body.joiningDate === "string" ? req.body.joiningDate : "";
  const address = typeof req.body.address === "string" ? req.body.address.trim() : "";
  const city = typeof req.body.city === "string" ? req.body.city.trim() : "";
  const gender = typeof req.body.gender === "string" ? req.body.gender : "";
  const dob = typeof req.body.dob === "string" ? req.body.dob : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const monthlySalary = Number(req.body.monthlySalary);
  const joiningDateValue = new Date(`${joiningDate}T00:00:00Z`);
  if (!fullName || !/^[a-z0-9._-]{3,30}$/.test(username) || !designation ||
      !/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) || Number.isNaN(joiningDateValue.getTime()) ||
      joiningDateValue.toISOString().slice(0, 10) !== joiningDate) {
    return res.status(400).json({ error: "Enter the staff name, valid username, designation and joining date" });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address" });
  if (mobile && !/^\+?[0-9]{7,15}$/.test(mobile)) return res.status(400).json({ error: "Enter a valid mobile number" });
  if (!Number.isFinite(monthlySalary) || monthlySalary < 0 || monthlySalary > 9999999999.99) {
    return res.status(400).json({ error: "Enter a valid monthly salary" });
  }
  if (password && password.length < 10) return res.status(400).json({ error: "Password must be at least 10 characters" });
  const hash = password ? await bcrypt.hash(password, 12) : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE users SET full_name=$2,username=$3,email=$4,mobile=$5,gender=$6,date_of_birth=$7,city=$8,
                        staff_designation=$9,staff_address=$10,staff_joining_date=$11,monthly_salary=$12,
                        email_verified=CASE WHEN email IS DISTINCT FROM $4::varchar THEN false ELSE email_verified END,
                        password_hash=COALESCE($13,password_hash),updated_at=NOW()
       WHERE id=$1 AND role='teacher'
       RETURNING id,role,username,full_name,email,mobile,staff_designation,staff_joining_date,monthly_salary`,
      [id,fullName,username,email||null,mobile||null,gender||null,dob||null,city||null,designation,address||null,
        joiningDate,monthlySalary,hash]
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Staff account not found" });
    }
    await client.query(
      `INSERT INTO staff_salary_periods (staff_id,period_month,salary_amount)
       SELECT id,date_trunc('month',CURRENT_DATE)::date,monthly_salary
       FROM users WHERE id=$1 AND active=true AND staff_joining_date<=CURRENT_DATE
       ON CONFLICT (staff_id,period_month) DO UPDATE SET salary_amount=EXCLUDED.salary_amount`,
      [id]
    );
    await ensureStaffSalaryPeriods(id, client);
    await client.query("COMMIT");
    await audit(req, "staff.update", "user", id, { salaryUpdated: true });
    res.json({ user: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23505") return res.status(409).json({ error: "Username, email or mobile already exists" });
    console.error("Unable to update staff account:", error);
    res.status(500).json({ error: "Unable to update staff account" });
  } finally {
    client.release();
  }
});

app.patch("/api/admin/staff/:id/status", requireRole("owner"), async (req, res) => {
  const id = Number(req.params.id);
  const active = req.body.active;
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "Invalid staff account" });
  if (typeof active !== "boolean") return res.status(400).json({ error: "Choose whether to activate or archive this account" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const employee = await client.query(
      "SELECT id,active FROM users WHERE id=$1 AND role='teacher' FOR UPDATE",
      [id]
    );
    if (!employee.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Staff account not found" });
    }
    if (employee.rows[0].active === active) {
      await client.query("COMMIT");
      return res.json({ ok: true, active });
    }

    if (!active) {
      await ensureStaffSalaryPeriods(id,client);
      await client.query("UPDATE users SET active=false,updated_at=NOW() WHERE id=$1", [id]);
      await client.query(
        `DELETE FROM "session"
         WHERE sess->'user'->>'id'=$1::text`,
        [id]
      );
    } else {
      await client.query("UPDATE users SET active=true,updated_at=NOW() WHERE id=$1", [id]);
      await client.query(
        `INSERT INTO staff_salary_periods (staff_id,period_month,salary_amount)
         SELECT id,date_trunc('month',CURRENT_DATE)::date,monthly_salary
         FROM users WHERE id=$1 AND staff_joining_date<=CURRENT_DATE
         ON CONFLICT (staff_id,period_month) DO NOTHING`,
        [id]
      );
    }
    await client.query("COMMIT");
    try {
      await audit(req,active?"staff.restore":"staff.archive","user",id);
    } catch (error) {
      console.error("Staff status changed but audit logging failed:", error);
    }
    res.json({ ok: true, active });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Unable to change staff account status:", error);
    res.status(500).json({ error: "Unable to update staff account status" });
  } finally {
    client.release();
  }
});

app.post("/api/admin/staff/:id/salary-payments", requireRole("owner"), async (req, res) => {
  const id = Number(req.params.id);
  const periodMonth = typeof req.body.periodMonth === "string" ? req.body.periodMonth : "";
  const paymentDate = new Date(`${periodMonth}T00:00:00Z`);
  const amount = Number(req.body.amount);
  const paymentMethod = typeof req.body.paymentMethod === "string" ? req.body.paymentMethod.trim() : "Cash";
  const receiptNumber = typeof req.body.receiptNumber === "string" ? req.body.receiptNumber.trim() : "";
  const note = typeof req.body.note === "string" ? req.body.note.trim() : "";
  if (!Number.isInteger(id) || id < 1 || !/^\d{4}-\d{2}-01$/.test(periodMonth) ||
      Number.isNaN(paymentDate.getTime()) || paymentDate.toISOString().slice(0, 10) !== periodMonth) {
    return res.status(400).json({ error: "Select a valid salary month" });
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99) {
    return res.status(400).json({ error: "Enter a valid payment amount" });
  }
  if (!["Cash","UPI","Bank Transfer","Cheque","Other"].includes(paymentMethod)) {
    return res.status(400).json({ error: "Select a valid payment method" });
  }
  await ensureStaffSalaryPeriods(id);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const period = await client.query(
      `SELECT id,salary_amount FROM staff_salary_periods
       WHERE staff_id=$1 AND period_month=$2 AND period_month<=date_trunc('month',CURRENT_DATE)::date
       FOR UPDATE`,
      [id,periodMonth]
    );
    if (!period.rowCount) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "No salary is due for the selected month" });
    }
    const paid = await client.query(
      "SELECT COALESCE(SUM(amount),0) AS paid_amount FROM staff_salary_payments WHERE salary_period_id=$1",
      [period.rows[0].id]
    );
    const due = Number(period.rows[0].salary_amount)-Number(paid.rows[0].paid_amount);
    if (amount > due + 0.000001) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: `Payment cannot exceed the remaining due of Rs. ${Math.max(due,0).toFixed(2)}` });
    }
    const result = await client.query(
      `INSERT INTO staff_salary_payments
         (salary_period_id,amount,payment_method,receipt_number,note,recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [period.rows[0].id,amount,paymentMethod,receiptNumber||null,note||null,req.session.user.id]
    );
    await client.query("COMMIT");
    await audit(req, "staff.salary_payment", "staff_salary_payment", result.rows[0].id, { staffId:id,periodMonth,amount });
    res.status(201).json({ payment: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Unable to record staff salary payment:", error);
    res.status(500).json({ error: "Unable to record salary payment" });
  } finally {
    client.release();
  }
});

app.post("/api/account/password-reset/request", authLimiter, async (req, res) => {
  if (!process.env.SMTP_HOST) {
    return res.status(503).json({ error: "Email recovery is not configured. Contact the CPCC owner or set up SMTP." });
  }
  const identifier = typeof req.body.identifier === "string" ? req.body.identifier.trim().toLowerCase() : "";
  if (!identifier) return res.status(400).json({ error: "Enter your registered email or mobile number" });

  const user = await pool.query(
    `SELECT id, email FROM users
     WHERE active=true AND (LOWER(email)=$1 OR LOWER(username)=$1 OR mobile=$1)
     LIMIT 1`,
    [identifier]
  );
  if (user.rowCount && user.rows[0].email) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const savedToken = await pool.query(
      `INSERT INTO password_reset_tokens (user_id,token_hash,expires_at)
       VALUES ($1,$2,NOW()+INTERVAL '1 hour') RETURNING id`,
      [user.rows[0].id, tokenHash]
    );
    const resetUrl = new URL("/reset-password.html", process.env.APP_URL || "http://localhost:4173");
    resetUrl.searchParams.set("token", token);
    try {
      await sendEmail(
        user.rows[0].email,
        "Reset your CPCC password",
        `Use this one-time link within one hour to reset your password:\n\n${resetUrl.toString()}`
      );
    } catch (error) {
      await pool.query("DELETE FROM password_reset_tokens WHERE id=$1", [savedToken.rows[0].id]);
      console.error("Password reset email could not be sent:", error);
      return res.status(503).json({ error: "Could not send the reset email. Check SMTP settings or contact the CPCC owner." });
    }
  }
  res.status(202).json({ message: "If the account has a registered email, a reset link has been sent." });
});

app.post("/api/account/reset-password", authLimiter, async (req, res) => {
  const token = typeof req.body.token === "string" ? req.body.token : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!token || password.length < 10) {
    return res.status(400).json({ error: "Use a valid reset link and a password of at least 10 characters" });
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const reset = await client.query(
      `SELECT prt.id, prt.user_id
       FROM password_reset_tokens prt
       JOIN users u ON u.id=prt.user_id
       WHERE prt.token_hash=$1 AND prt.consumed=false AND prt.expires_at>NOW() AND u.active=true
       FOR UPDATE OF prt`,
      [tokenHash]
    );
    if (!reset.rowCount) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "This reset link is invalid or expired. Request a new one." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await client.query("UPDATE users SET password_hash=$1,updated_at=NOW() WHERE id=$2", [passwordHash, reset.rows[0].user_id]);
    await client.query("UPDATE password_reset_tokens SET consumed=true WHERE user_id=$1", [reset.rows[0].user_id]);
    await client.query("COMMIT");
    res.json({ ok: true, message: "Password updated. You can now log in." });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Password reset rollback failed:", rollbackError);
    }
    console.error("Password reset failed:", error);
    res.status(500).json({ error: "Unable to reset password" });
  } finally {
    client.release();
  }
});

app.use(express.static(__dirname, {
  extensions: ["html"],
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(".html")) res.setHeader("Cache-Control", "no-store");
  }
}));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.use((req, res) => res.status(404).send("Not found"));

const port = Number(process.env.PORT || 4173);
app.listen(port, () => {
  console.log(`CPCC server running at http://localhost:${port}`);
});
