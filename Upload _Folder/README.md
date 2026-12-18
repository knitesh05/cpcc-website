# CPCC Student Management

## Requirements

- Node.js 18 or newer
- PostgreSQL 14 or newer
- SMTP account optional for email notifications

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to the PostgreSQL database connection string.
3. Set a long random `SESSION_SECRET`.
4. Install dependencies:

   ```powershell
   npm install
   ```

5. Apply the idempotent database schema (existing student and payment records are retained):

   ```powershell
   npm run setup-db
   ```

6. Start the website:

   ```powershell
   npm start
   ```

7. Open:
   - Public CPCC website: `http://localhost:4173/`
   - Student login: `http://localhost:4173/student-login.html`
   - Admin panel: `http://localhost:4173/admin.html`

## First login

Open `/admin.html`. If no owner account exists, the setup screen will create the first secure owner account. Additional owner/teacher accounts can be created from the Admin > Staff Accounts section.

## Staff accounts and salary tracking

Owners can open **Staff Accounts** to add and search teacher/staff profiles. A staff account includes its own username and password for admin access, contact and joining details, designation, and monthly salary. Open a profile to review the monthly salary statement or record a payment with its method, receipt/reference, and note.

Salary is accrued by month from the recorded joining month. Each month keeps its own salary amount, so changing the monthly salary updates the current month without rewriting past periods. Payments are applied to a selected month's balance; any unpaid amount remains outstanding and carries forward in the total balance. Owner accounts are administrative accounts and are not included in payroll.

Deleting a staff account from the active directory archives it and disables that staff login, while preserving salary and payment history. Owners can review archived staff from the **Archived staff** filter and restore an account when needed. Restored accounts resume salary tracking from the current month; no salary is added for archived months.

## Student accounts and email

Visitors can request a student account using **Sign Up** on the public homepage. New registrations are stored as pending and cannot log in until an owner or teacher approves them from Admin > Students. Admins can also continue creating student accounts directly and assigning credentials. Approved students sign in at `/student-login.html`; the owner can change a student's username or reset a password from the Edit Student form. Email is required for public registration; mobile is optional and unique when supplied.

Students already in the database from the previous self-registration flow can continue to sign in using their registered email or mobile and existing password. Admins can also assign them a unique username from Admin > Edit.

Students who forget credentials should contact the owner or teacher. Admin accounts can request a password reset link by email; password reset links require SMTP configuration.

The student dashboard's **Student History** section shows login/logout sessions, active time while the dashboard tab is visible, and dashboard navigation clicks. It does not collect passwords or form text. Owners can review a student's activity from Admin > Students > View > View Student Activity.

Admins can enable or disable a student's LMS login from the Students list. New payment entries remain pending until an owner or teacher confirms them; only confirmed payments count toward the paid balance. The student dashboard reads fees and payment history from the database.

Archiving a student disables login while retaining the student profile and payment history.

The public homepage includes an English/Hindi selector. Its choice is stored in the browser and carried across the homepage, student login, and password reset pages.

The public and student **Free Materials** pages show verified public resources, the existing CPCC SSC PDF, and active links added under Admin > Study Materials. Admin-added links are validated as HTTPS URLs and can be edited or removed without deleting their history.

Course progress is stored per student and course. For lessons configured in `zeta-prep-config.js`, the LMS saves the last watched lesson and playback position, and records completion only when the embedded video ends. Opening a course or video does not increase completion progress. Playlist/video mappings are only configured for the classes and subjects present in that file; other courses remain unconfigured until verified lesson mappings are added.

When deploying these schema additions to an existing database, make a fresh backup first, then run `npm run setup-db`. The setup applies the additive `student_course_progress` and `study_materials` tables; it does not reset existing student or payment records. Do not use a database reset or drop existing tables.

To enable email delivery, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `APP_URL` in `.env`, then restart the server. Keep SMTP credentials private and never paste them into chat.
