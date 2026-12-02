# Frontend authentication integration

## Implementation prompt

Integrate the existing FastAPI authentication endpoints into the Smart Course Creator React and TypeScript frontend. Inspect the current forms, routes, and shared API client first. Reuse the existing design and implement only missing authentication behavior.

Read `VITE_API_ORIGIN` from the Vite environment and append `/api/v1/auth`. Send JSON bodies and use `credentials: 'include'` so the browser accepts and sends the HttpOnly refresh cookie. Keep the access token in memory. Keep JWT signing, database access, and SMTP credentials on the backend.

- **Registration and verification.** On signup, show the check-your-email screen after HTTP 202. Handle the frontend link `/verify-email?token=...` by capturing the token in memory, removing it from the address bar, and confirming it with the API when the user selects **Verify email**. Offer a resend action if the link has expired or was already used.
- **Sign-in and protected routes.** On successful login, use the returned `user` and `access_token`. Send the access token as a bearer credential to protected endpoints such as `GET /me`. On reload, wait for session restoration before redirecting. Refresh and retry a protected request at most once after a 401. Coordinate refreshes across requests and tabs because replaying a rotated cookie revokes its session family.
- **Password recovery and change.** Show the same forgot-password acknowledgement for every address. Handle `/reset-password?token=...` like the verification link and submit the new password with the token. Direct the user to sign in after a successful reset. The signed-in change-password form requires the current password and a bearer token.
- **Logout.** On HTTP 204, clear in-memory session state and navigate to sign-in. Skip JSON parsing for the empty response body.
- **Forms and errors.** Use accessible labels, enforce 8–256 characters for new passwords, and prevent duplicate submissions. Handle invalid links (400), invalid credentials or expired sessions (401), unverified accounts (403 on login), duplicate emails (409), invalid input (422), and throttling (429). Keep passwords and tokens out of logs and browser storage.

Run frontend lint, type checking, and the production build. Verify signup through logout in a browser, including password recovery, reload on a protected route, and expired links. Record whether email delivery used Gmail or a test inbox.

## API walkthrough with curl

Run these blocks in one **Bash or Git Bash** session with `curl` and `jq` installed. Start the API first and use a disposable test account with an inbox you can access. The prompts keep passwords and tokens out of shell history. The temporary cookie jar lets curl act like a browser between requests.

```bash
api="${VITE_API_ORIGIN:-http://localhost:8000}/api/v1/auth"
jar=$(mktemp)
trap 'rm -f -- "$jar"' EXIT
read -rp 'Test email: ' email
read -rsp 'Test password (8–256 characters): ' password; echo
credentials() {
  jq -cn --arg e "$email" --arg p "$password" '{email:$e,password:$p}'
}
email_body() { jq -cn --arg e "$email" '{email:$e}'; }
```

### Register and verify

Signup returns **202**. The optional resend request also returns **202**. Copy the value of the `token` query parameter from the verification email. Successful verification returns **200**.

```bash
credentials | curl -sS --json @- "$api/signup"

# Optional, if you need another verification email
email_body | curl -sS --json @- "$api/verification/resend"

read -rsp 'Verification token: ' verification; echo
jq -cn --arg t "$verification" '{token:$t}' |
  curl -sS --json @- "$api/verify-email"
```

### Sign in, read the profile, and refresh

Login returns **200**, a JSON access token, and a refresh cookie. Refresh returns another access token and rotates the cookie. Use the same jar for both reading and writing so subsequent requests use the latest cookie.

```bash
access=$(credentials | curl -fsS -c "$jar" --json @- "$api/login" | jq -er '.access_token')
curl -sS -H "Authorization: Bearer $access" "$api/me"

access=$(curl -fsS -X POST -b "$jar" -c "$jar" "$api/refresh" | jq -er '.access_token')
curl -sS -H "Authorization: Bearer $access" "$api/me"
```

### Change password and sign out

Change returns **200** and revokes other sessions. Logout revokes the current session and returns **204** with an empty body.

```bash
read -rsp 'New test password: ' changed; echo
jq -cn --arg old "$password" --arg new "$changed" '{current_password:$old,new_password:$new}' |
  curl -sS -H "Authorization: Bearer $access" --json @- "$api/password/change"

curl -sS -o /dev/null -w 'Logout HTTP %{http_code}\n' -X POST -b "$jar" -c "$jar" "$api/logout"
```

### Recover the account by email

Forgot password returns **202**. Copy the token from the reset email. Reset returns **200** and revokes existing sessions. Reusing the same reset token returns **400**.

```bash
email_body | curl -sS --json @- "$api/password/forgot"
read -rsp 'Reset token: ' reset; echo
read -rsp 'Replacement test password: ' password; echo
jq -cn --arg t "$reset" --arg p "$password" '{token:$t,new_password:$p}' |
  curl -sS --json @- "$api/password/reset"

# Confirm the replacement password works without printing the access token.
credentials | curl -fsS -c "$jar" --json @- "$api/login" | jq '.user'
curl -sS -X POST -b "$jar" -c "$jar" "$api/logout"
unset access password changed verification reset
```
