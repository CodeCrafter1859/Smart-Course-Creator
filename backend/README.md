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

Edit `backend/.env` with these values:

| Setting | Local value |
| --- | --- |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `5432` |
| `DB_NAME`, `DB_USER` | `smart_course_creator`, `course_app` |
| `DB_PASSWORD` | The password you set in PostgreSQL |
| `JWT_SECRET` | The generated secret. Keep the same value across restarts. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` for local development |
| `FRONTEND_LAN_ORIGIN` | Optional. Set this to your frontend's local network origin when accessing it over Wi-Fi or LAN. Otherwise, omit this setting. |

For email delivery, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` to your provider's STARTTLS settings. For Gmail, use `smtp.gmail.com`, port `587`, your Gmail address as the username and sender, and a Google App Password.

## 4. Start the backend

Run from the `backend` directory:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8000
```

The backend creates missing database tables on startup. When Uvicorn prints `Application startup complete`, the local server is ready on port `8000`. Press Ctrl+C to stop it.
