# Smart Course Creator backend

Start PostgreSQL, configure the database, JWT and SMTP settings in `.env` from `.env.example`, then run these commands from the backend directory using the backend virtual environment.

```sh
python -m pip install -r requirements.txt
python -m uvicorn app.main:create_app --factory
```

FastAPI serves interactive API documentation at `/docs` and the OpenAPI contract at `/openapi.json`. Sign up, verify your email, and sign in through `/api/v1/auth`. Send the returned access token as `Authorization: Bearer <access_token>` on every profile and picture request.

## Profile API

### Permanent account deletion

Send `DELETE /api/v1/auth/delete-account` with the account's bearer token, `Content-Type: application/json`, and the JSON body `{"current_password":"…"}`. The bearer token identifies the account. Success returns `204 No Content` and clears the refresh cookie if it belongs to that account.

Deletion removes the user, profile, sessions on all devices, and outstanding email verification and password reset tokens in one database transaction. Profile picture cleanup runs after commit. If the filesystem is temporarily unavailable, the existing cleanup task retries. Registering again with the same email creates a new account.

An invalid or revoked session returns `401`, an incorrect password or disallowed browser origin returns `403`, invalid request fields return `422`, and rate-limited attempts return `429`.

### Profile endpoints

| Method | Path | Request and response |
| --- | --- | --- |
| GET | `/api/profile` | Returns the signed-in user's profile (200). |
| PATCH | `/api/profile` | Accepts a partial JSON object and returns the updated profile (200). Omitted fields retain their values. Explicit null clears a field. |
| POST | `/api/profile/picture` | Send raw JPEG, PNG or WebP bytes with the matching image Content-Type. Returns the profile with its picture URL (200). |
| DELETE | `/api/profile/picture` | Removes the picture. Repeated requests also return 204. |
| GET | `/media/profile/{user_id}/profile.webp` | Use the returned URL with the same bearer token to read the owner's WebP. A missing picture or another owner's URL returns 404. |

The response includes `user_id`, `full_name`, `email`, `profile_picture_url`, `bio`, `date_of_birth`, `gender`, `country`, `state`, `occupation`, `created_at`, and `updated_at`. The picture URL is relative to the API origin and is null when the file is absent. The initial update timestamp equals the account creation time. Optional personal fields start as null, except for a name supplied at registration.

PATCH accepts `full_name` and `occupation` (up to 200 characters), `bio` (2000), `gender`, `country`, and `state` (100 each), and a calendar `date_of_birth` in YYYY-MM-DD format through today. Text is trimmed. Blank strings, unknown keys, and read-only fields return 422.

```sh
curl -X PATCH "$API/api/profile" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"occupation":"Teacher","bio":null}'
curl "$API/api/profile/picture" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: image/png" --data-binary @portrait.png
```

Uploads accept single-frame images up to 5 MiB and 12 megapixels. Pictures are re-encoded with a maximum edge of 1024 pixels. Invalid credentials return 401, a disallowed browser origin returns 403, oversized input returns 413, unsupported or mismatched media types return 415, and undecodable images return 422. Each worker permits 10 uploads per account and 30 per client IP per minute, with two concurrent image conversions. Rate-limited requests return 429. Profile storage failures return 503.

## Database and media operations

On startup the backend creates `media/` with two directories, `documents/` and `profile/`. With a custom `PROFILE_MEDIA_ROOT`, it creates `documents/` beside the configured profile directory. User-specific directories are created on picture upload.

Startup creates missing tables using the backend's shared SQLAlchemy metadata. For an existing PostgreSQL installation, after the auth schema has been initialized and its creation timestamps upgraded, run `python -m alembic upgrade head` from the backend directory. Alembic records the migration in the configured database. Existing users can also initialize their row on first access. Signup writes both rows in one transaction. PostgreSQL enforces one profile per account through a cascading primary-key foreign key. Name, email and creation time are read from the account.

Mount persistent storage at `media/profile` or set `PROFILE_MEDIA_ROOT` to the equivalent directory. All workers sharing a database must share this storage with atomic same-directory rename support. Give the backend exclusive write access and back it up with the database. Serve pictures through FastAPI so bearer authorization applies.

Each upload stages the converted file inside its owner's directory. A PostgreSQL account row lock serializes changes. The database commits the relative picture path and a version identifier before the staged file replaces `profile.webp`. Recovery covers process interruption. Durability across power loss depends on the filesystem and coordinated backups. Readers finish interrupted operations under the same lock. An application lifespan task reconciles staged files and removes pictures for deleted accounts on startup and every minute. A successful picture deletion removes the file before responding. To roll back the application, retain the additive profile table and media directory for a subsequent upgrade.

Run `python -m pytest` from this directory. The optional PostgreSQL integration test uses a temporary schema in the configured local database when `RUN_POSTGRES_TESTS=1`.
