"""Run with Vite on localhost:5173, Python Playwright installed, and Chrome available."""
import re
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class DeleteAccountSettingsTest(unittest.TestCase):
    def test_confirm_cancel_retry_and_cleanup(self):
        user = dict(id="fixture", email="learner@example.test", full_name="Test Learner",
                    email_verified=True, theme="light")
        deletes = []
        logouts = []
        outcome = "hold"

        def intercept(route):
            path = urlsplit(route.request.url).path
            if path.endswith("/delete-account"):
                deletes.append(route)
                if outcome == "disconnect":
                    route.abort("connectionreset")
                elif outcome == "success":
                    route.fulfill(status=204)
            elif path.endswith("/logout"):
                logouts.append(path)
                route.fulfill(status=204)
            elif path.endswith("/refresh"):
                route.fulfill(json={"user": user, "access_token": "fixture"})
            elif path.endswith("/me") or path == "/api/profile":
                route.fulfill(json=user)
            else:
                route.abort()

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome")
            page = browser.new_page(service_workers="block")
            page.route(re.compile(r"^https?://[^/]+/api/"), intercept)
            page.goto("http://localhost:5173/settings")
            trigger = page.get_by_role("button", name="Delete Account", exact=True)
            dialog = page.get_by_role("dialog", name="Delete account?")
            password = dialog.get_by_label("Current password")
            confirm = dialog.get_by_role("button", name="Permanently delete account")
            for cancel in ("Cancel", "Escape"):
                trigger.click()
                expect(password).to_have_value("")
                password.fill("  disposable fixture  ")
                if cancel == "Escape":
                    page.keyboard.press("Escape")
                else:
                    dialog.get_by_role("button", name=cancel).click()
                expect(trigger).to_be_focused()
                self.assertFalse(deletes)

            trigger.click()
            expect(password).to_have_value("")
            password.fill("  disposable fixture  ")
            for status, reason in [(403, "Incorrect password."), (403, "Origin rejected."),
                                   (422, "Check the password."), (429, "Try again later.")]:
                with page.expect_request("**/delete-account"):
                    confirm.click()
                expect(dialog.get_by_role("button", name="Deleting account…")).to_be_disabled()
                dialog.locator("form").evaluate("form => form.requestSubmit()")
                page.keyboard.press("Escape")
                expect(dialog).to_be_visible()
                self.assertEqual(len(deletes), 1)
                deletes.pop().fulfill(status=status, json={"detail": reason})
                expect(dialog.get_by_role("alert")).to_have_text(reason)

            outcome = "disconnect"
            confirm.click()
            expect(dialog.get_by_role("alert")).to_contain_text("could not be confirmed")
            self.assertEqual(len(deletes), 1)
            outcome = "success"
            confirm.click()
            expect(page).to_have_url("http://localhost:5173/")
            self.assertEqual(len(deletes), 2)
            expect(page.get_by_role("status")).to_have_text("Your account has been deleted.")
            expect(page.get_by_text("Test Learner")).to_have_count(0)
            self.assertFalse(logouts)
            browser.close()


if __name__ == "__main__":
    unittest.main()
