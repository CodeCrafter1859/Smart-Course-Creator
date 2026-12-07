# Smart Course Creator backend setup

## Prerequisites

- Python 3.11 or newer with `pip` and `venv`.
- A running PostgreSQL server and the `psql` command-line client. For a fresh installation, use a PostgreSQL administrator account to create the application database.
- An SMTP account that supports STARTTLS if you want to send verification and password reset emails.

## 1. Install dependencies

From the repository root, run these commands in PowerShell. Use the virtual environment's Python for the remaining steps.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## 2. Create the database

For a fresh local setup, open a PostgreSQL administrator session:

```powershell
psql -h 127.0.0.1 -U postgres -d postgres
```

At the `psql` prompt, create the application user, set its password when prompted, and create a database it owns.

```sql
CREATE ROLE course_app LOGIN;
\password course_app
CREATE DATABASE smart_course_creator OWNER course_app;
\q
```

## 3. Configure the environment

Create `.env` from the template if needed, then generate a signing secret.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(32))"
```

Edit `backend/.env` using the variables below. Replace credential placeholders with your own values.

| Variable | Example or default | Purpose |
| --- | --- | --- |
| `DB_HOST` | `127.0.0.1` | PostgreSQL server address. |
| `DB_PORT` | `5432` | PostgreSQL server port. |
| `DB_USER` | `course_app` | Database role that owns the application database. |
| `DB_PASSWORD` | `<database-password>` | Password you set for the database role. |
| `DB_NAME` | `smart_course_creator` | Application database name. |
| `JWT_SECRET` | `<generated-secret>` | Random signing secret of at least 32 characters. Keep it consistent across restarts. |
| `ACCESS_TOKEN_TTL_MINUTES` | `15` | Access token lifetime in minutes. |
| `REFRESH_TOKEN_TTL_DAYS` | `14` | Refresh token lifetime in days. |
| `EMAIL_VERIFICATION_TTL_MINUTES` | `1440` | Email verification link lifetime in minutes. |
| `PASSWORD_RESET_TTL_MINUTES` | `60` | Password reset link lifetime in minutes. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Exact frontend origin used for browser access and email links. |
| `FRONTEND_LAN_ORIGIN` | `http://192.168.0.167:5173` | Optional. Additional frontend origin for Wi-Fi or LAN access. Use your development machine's address, or omit this setting. |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP server supporting STARTTLS. |
| `SMTP_PORT` | `587` | SMTP server port. |
| `SMTP_USERNAME` | `<smtp-username>` | Mail provider username for sending emails. |
| `SMTP_PASSWORD` | `<smtp-password-or-app-password>` | Mail provider password or app password. |
| `SMTP_FROM_EMAIL` | `<sender-email-address>` | Sender address authorized by your mail provider. |
| `SMTP_DAILY_LIMIT` | `100` | Rolling 24-hour email send budget per process. |
| `VITE_API_ORIGIN` | `http://localhost:8000` | Backend origin read by the frontend from this shared environment file. |

For email delivery, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` to your provider's STARTTLS settings. For Gmail, use `smtp.gmail.com`, port `587`, your Gmail address as the username and sender, and a Google App Password.

## 4. Start the backend

Run from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8000
```

The backend creates missing database tables on startup. When Uvicorn prints `Application startup complete`, the local server is ready on port `8000`. Press Ctrl+C to stop it.

For existing databases, apply schema migrations from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Migration `0002_remove_profile_state` removes `user_profiles.state` and its stored
values. Profile API responses and request schemas no longer include `state`;
PATCH requests containing it return 422. Downgrading restores a nullable column,
but cannot recover the removed values.
