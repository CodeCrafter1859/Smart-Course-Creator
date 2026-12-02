# Smart Course Creator

Smart Course Creator currently provides account registration, email verification, sign-in, and password recovery. A React frontend handles the browser flows, and a FastAPI backend stores accounts and sessions in PostgreSQL and sends account emails through SMTP.

Clone the repository with Git. The setup commands below use PowerShell unless labeled otherwise.

```powershell
git clone https://github.com/CodeCrafter1859/Smart-Course-Creator.git
cd Smart-Course-Creator
Copy-Item backend/.env.example backend/.env
```

Both services read `backend/.env`. Keep this local file private. For a first run, install the frontend, complete the backend setup in section 2, then run the two servers in separate terminals.

## 1. Frontend

The sign-up screen provides password confirmation, visibility controls, and strength feedback. Users can verify an email address, request another verification link, sign in, view their account email, change or reset a password, and sign out. The sign-in form can remember an email address. The interface supports light and dark themes and keeps the theme choice for the browser tab's session.

### Stack and layout

The frontend uses React 19 and React DOM with TypeScript and Vite. Tailwind CSS and its Vite plugin handle styling. Lucide React supplies icons, and Fontsource supplies the Plus Jakarta Sans font. The project uses Oxlint for linting and Node's built-in test runner for tests.

| Path under `frontend/` | Responsibility |
| --- | --- |
| `index.html`, `src/main.tsx`, `src/App.tsx` | HTML entry point, React mounting, and root component |
| `src/features/auth/` | Account screens, sign-in and sign-up forms, navigation, and theme selection |
| `src/common/api/` | HTTP requests, error handling, access tokens, and coordinated session refresh |
| `src/index.css`, `src/assets/`, `public/` | Global styles, bundled images, and static files |
| `tests/` | Client tests for concurrent refresh and retry behavior |
| `vite.config.ts`, `tsconfig*.json`, `.oxlintrc.json` | Build, TypeScript, and lint configuration |

### Install and configure

Use Node.js 22.12 or newer with npm and a browser that supports the Web Locks API. From the repository root, install the versions in the lockfile.

```powershell
cd frontend
npm ci
```

Set `VITE_API_ORIGIN=http://localhost:8000` in **`backend/.env`**. Vite reads this directory even when started from `frontend/`. The value is the public API origin. The client appends `/api/v1/auth/` itself. Restart Vite after editing the file, or rebuild if serving a production bundle.

### Run, build, and test

Run these commands from `frontend/`. Start the development server after configuring the backend, then open [the local frontend](http://localhost:5173). Using `localhost` consistently for both services lets the browser send the refresh cookie.

```powershell
npm run dev -- --port 5173 --strictPort
```

```powershell
npm test         # Run client tests with mocked HTTP requests
npm run lint     # Check source with Oxlint
npm run build    # Type-check and write the production bundle to dist/
npm run preview -- --port 5173 --strictPort
```

Stop the development server before running preview on the same port. This keeps the browser origin aligned with the backend configuration.

## 2. Backend

The FastAPI service validates account requests, hashes passwords with Argon2, and issues short-lived JWT access tokens and rotating refresh cookies. Verification and password-reset emails contain expiring, single-use links. The API rate-limits sign-up, login, verification resend, and password recovery requests in memory.

### Stack and layout

Uvicorn serves the API. SQLAlchemy and psycopg connect to PostgreSQL. Pydantic Settings loads configuration, and email-validator validates addresses. Authentication uses argon2-cffi, PyJWT, and limits. The mailer uses Python's SMTP and TLS libraries. Tests use pytest and FastAPI's HTTPX-backed test client.

| Path under `backend/` | Responsibility |
| --- | --- |
| `app/main.py` | Application factory, schema initialization, authentication routes, and request limits |
| `app/core/config.py` | Environment settings, database URL, and origin validation |
| `app/db/base.py`, `app/auth/schema.py` | SQLAlchemy metadata and account, session, and email-token table definitions |
| `app/auth/mailer.py` | Verification and password-reset email delivery |
| `tests/` | Authentication flows and database configuration tests |
| `requirements.txt`, `.env.example` | Python dependencies and local configuration template |

### Install and create the database

Install Python 3.11 or newer, a running PostgreSQL server, and its `psql` client. Have an SMTP account ready to receive verification links at a test inbox. In a new terminal at the repository root, create a virtual environment and install the dependencies.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

On macOS or Linux, use `python3 -m venv .venv` and `source .venv/bin/activate` in place of the Windows environment commands.

Connect as a PostgreSQL administrator, then create a local application role and database. The password prompt keeps the role password out of the command history.

```powershell
psql -h 127.0.0.1 -p 5432 -U postgres -d postgres
```

```postgresql
CREATE ROLE course_app LOGIN;
\password course_app
CREATE DATABASE smart_course_creator OWNER course_app;
\q
```

Set `DB_USER=course_app` in `backend/.env` and set `DB_PASSWORD` to the password you just chose. At startup, the API creates missing `users`, `auth_sessions`, and `email_tokens` tables. It also converts a legacy integer `users.created_at` column to a PostgreSQL timestamp with time zone. Starting the API runs these schema steps. The repository has no separate migration command.

### Environment variables

Edit the copy of [backend/.env.example](backend/.env.example) created during setup. Generate a signing secret locally and paste the result into `JWT_SECRET`. Keep it stable across restarts.

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

| Variable | Local value or purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT` | PostgreSQL host and port, typically `127.0.0.1` and `5432` |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Database name, application role, and its password |
| `JWT_SECRET` | Required signing secret of at least 32 characters |
| `ACCESS_TOKEN_TTL_MINUTES`, `REFRESH_TOKEN_TTL_DAYS` | Access token lifetime in minutes (default 15) and refresh session lifetime in days (default 14) |
| `EMAIL_VERIFICATION_TTL_MINUTES`, `PASSWORD_RESET_TTL_MINUTES` | Email link lifetimes in minutes (defaults 1440 and 60, respectively) |
| `FRONTEND_ORIGIN` | Exact browser origin for credentialed requests and emailed links. Defaults to `http://localhost:5173`. Non-loopback hosts require HTTPS. |
| `VITE_API_ORIGIN` | Public backend origin used by the frontend, locally `http://localhost:8000` |
| `SMTP_HOST`, `SMTP_PORT` | Authenticated STARTTLS server. Defaults to `smtp.gmail.com` on port `587`. |
| `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` | Mail account login, SMTP password, and authorized sender address |
| `SMTP_DAILY_LIMIT` | Rolling 24-hour send budget per process, from 1 to 100 (default 100) |

### Authentication and SMTP

For Gmail, enable 2-Step Verification on the sending account and create an App Password. Use the Gmail address for `SMTP_USERNAME` and `SMTP_FROM_EMAIL`, and the App Password for `SMTP_PASSWORD`. For another provider, supply a host and port that support STARTTLS followed by password authentication. Mail is sent in the background. If a request succeeds but the email never arrives, check the API log for `Authentication email delivery unavailable`, then check the SMTP settings and daily budget.

New passwords must be 8–256 characters. Sign-in requires a verified email address. The frontend keeps the access token in memory and sends it as an `Authorization: Bearer <access_token>` header. The API sets an HttpOnly, SameSite=Strict `refresh_token` cookie scoped to `/api/v1/auth` and marks it Secure when the frontend origin uses HTTPS. A password reset revokes all sessions for the account. A signed-in password change preserves the current session and revokes the others.

### Run and test

From `backend/`, with the virtual environment active, start the API.

```powershell
python -m uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8000
```

Open the [interactive API docs](http://localhost:8000/docs) to inspect request models and responses. To check the full flow, open the frontend, create an account with an inbox you can access, follow the emailed link, click **Verify email**, then sign in to see the account page.

Run the backend tests from the same directory. They use a temporary SQLite database and a recording mailer, so they can run independently of PostgreSQL and SMTP.

```powershell
python -m pytest
```

### API endpoints

All paths below are relative to `/api/v1/auth`. Send body fields as JSON. Login and refresh return `access_token`, `token_type`, and `user`. The user profile contains `id`, `email`, `email_verified`, and `theme`.

| Method | Path | JSON fields or credentials | Success |
| --- | --- | --- | --- |
| POST | `/signup` | `email`, `password` | 202 · Register and queue verification email |
| POST | `/verification/resend` | `email` | 202 · Request another verification link |
| POST | `/verify-email` | `token` | 200 · Confirm the email address |
| POST | `/login` | `email`, `password` | 200 · Return a session and set the refresh cookie |
| POST | `/refresh` | Refresh cookie | 200 · Return a fresh access token and rotate the cookie |
| GET | `/me` | Bearer access token | 200 · Return the signed-in user's profile |
| POST | `/logout` | Refresh cookie | 204 · Revoke the session and clear the cookie |
| POST | `/password/forgot` | `email` | 202 · Request a password-reset link |
| POST | `/password/reset` | `token`, `new_password` | 200 · Consume the link token and reset the password |
| POST | `/password/change` | Bearer access token plus `current_password`, `new_password` | 200 · Change the signed-in user's password |

Resend and forgot-password return generic acknowledgments to keep account eligibility private. Common errors include an invalid or expired link (400), invalid credentials or an expired session (401), unverified login (403), a duplicate registration (409), invalid input (422), and too many attempts (429).
