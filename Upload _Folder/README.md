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

5. Create database tables:

   ```powershell
   npm run setup-db
   ```

6. Start the website:

   ```powershell
   npm start
   ```

7. Open:
   - Student site: `http://localhost:4173`
   - Admin panel: `http://localhost:4173/admin.html`

## First login

Open `/admin.html`. If no owner account exists, the setup screen will create the first secure owner account. Additional owner/teacher accounts can be created from the Admin > Staff Accounts section.

## Staff accounts and salary tracking

Owners can open **Staff Accounts** to add and search teacher/staff profiles. A staff account includes its own username and password for admin access, contact and joining details, designation, and monthly salary. Open a profile to review the monthly salary statement or record a payment with its method, receipt/reference, and note.

Salary is accrued by month from the recorded joining month. Each month keeps its own salary amount, so changing the monthly salary updates the current month without rewriting past periods. Payments are applied to a selected month's balance; any unpaid amount remains outstanding and carries forward in the total balance. Owner accounts are administrative accounts and are not included in payroll.

Deleting a staff account from the active directory archives it and disables that staff login, while preserving salary and payment history. Owners can review archived staff from the **Archived staff** filter and restore an account when needed. Restored accounts resume salary tracking from the current month; no salary is added for archived months.

## Student accounts and email

Students do not self-register. An owner or teacher adds each student from the Admin panel and assigns a unique username and password. Share those credentials with the student; they sign in at `/` using that username and password. The owner can change a student's username or set a new password from the Edit Student form. Email and mobile are optional profile details, but must be unique when supplied.

Students already in the database from the previous self-registration flow have no username assigned. Open each such student in Admin > Edit, assign a unique username, and set a new password before sharing the new login details.

Students who forget credentials should contact the owner or teacher. Admin accounts can request a password reset link by email; password reset links require SMTP configuration.

The student dashboard's **Student History** section shows login/logout sessions, active time while the dashboard tab is visible, and dashboard navigation clicks. It does not collect passwords or form text. Owners can review a student's activity from Admin > Students > View > View Student Activity.

To enable email delivery, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `APP_URL` in `.env`, then restart the server. Keep SMTP credentials private and never paste them into chat.
