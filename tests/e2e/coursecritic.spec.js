// =============================================================
// tests/e2e/coursecritic.spec.js — End-to-end (E2E) tests for CourseCritic (#24)
// -------------------------------------------------------------
// Two groups of tests:
//   1) functional tests -verify primary, alternative, and exceptional
//      use cases (UC-1 - UC-7).
//      test identifiers TC - correspond to the test plan in Section 6 of the report.
//   2) security tests SEC - simulate attacks that would succeed against
//      an unprotected version of the application. In the secured version, all these
//      attacks should be blocked (meaning the tests will pass), whereas in an
//      unprotected version, they would cause a failure.
//
// the application is automatically launched on port 3100, as configured in
// playwright.config.js, using a fresh test database (data/test.sqlite)
// and pre-configured demo accounts.
// to run the tests, use the command: npx playwright test
// =============================================================
const { test, expect } = require('@playwright/test');


// for demo accounts - must match scripts/seed.js file 
// change them here only if every test uses these constants
const ADMIN     = { username: 'admin',     password: 'Admin123!' };
const MODERATOR = { username: 'moderator', password: 'Moderator123!' };
const STUDENT   = { username: 'andrei',    password: 'Andrei123!' };   // writes reviews
const STUDENT_2 = { username: 'michael',   password: 'Michael123!' };  // used for the lockout test


// -------------------------------------------------------------
// helper: log in through the real login form (like a user would).
// -------------------------------------------------------------
async function login(page, username, password) {
  await page.goto('/login');
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('button[type=submit]');
}

// -------------------------------------------------------------
// auxiliary mechanism: intercepts all calls to the JavaScript functions alert, confirm, and prompt.
// XSS payloads in security tests trigger alert(); the appearance of a dialog box
// indicates that the injected script has been EXECUTED—meaning the XSS attack was successful.
// the dialog box is then closed so that the test can continue.
// -------------------------------------------------------------
function watchDialogs(page) {
  const dialogs = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  return dialogs;
}

// =============================================================
// 1 the Functional Tests (use cases)
// =============================================================
test.describe('Functional tests (use cases)', () => {

  // TC-01 | UC-1 Account registration | standard scenario
  // steps: enter a username, an email address, and two matching passwords; submit the data.
  // expected result: redirection to the /login?registered=1 page with the message "Account created."
  test('TC-01 UC-1 register a new account', async ({ page }) => {
    await page.goto('/register');
    await page.fill('#username', 'newstudent');
    await page.fill('#email', 'newstudent@test.local');
    await page.fill('#password', 'Student123!');
    await page.fill('#confirm', 'Student123!');
    await page.click('button[type=submit]');
    await expect(page).toHaveURL(/\/login\?registered=1/);
    await expect(page.locator('.notice')).toContainText('Account created');
  });

  // TC-02 | UC-1 Account Registration | Alternative Scenario 3b
  // steps: The values ​​entered in the two password fields do not match.
  // expected result: The form is displayed again with the message "Passwords do not match";
  // no account is created.
  test('TC-02 UC-1 passwords that do not match are rejected', async ({ page }) => {
    await page.goto('/register');
    await page.fill('#username', 'someone');
    await page.fill('#email', 'someone@test.local');
    await page.fill('#password', 'Student123!');
    await page.fill('#confirm', 'Different123!');
    await page.click('button[type=submit]');
    await expect(page.locator('.error')).toContainText('Passwords do not match');
  });

// TC-04 | UC-2 System Login | Standard Scenario
// steps: Log in as the demo user — a student named MIchael (michael).
// expected result: The header displays the text "Signed in as michael".
  test('TC-04 UC-2 log in with correct password', async ({ page }) => {
    await login(page, 'michael', 'Michael123!');
    await expect(page.locator('.who')).toContainText('michael');
  });

// TC-05 | UC-2 System Login | Exception 3a
// steps: Attempt to log in with an incorrect password.
// expected result: A standard message, "Invalid username or password," is displayed. —
// this same message is used even if the user does not exist; this prevents an attacker from
// determining which usernames are registered in the system (preventing user enumeration).
  test('TC-05 UC-2 wrong password shows a generic error', async ({ page }) => {
    await login(page, 'michael', 'wrong-password');
    await expect(page.locator('.error')).toHaveText('Invalid username or password.');
  });

// TC-07 | UC-3 Course Search | main scenario
// steps: perform a search using the query "Security".
// expected result: exactly one course with "Security" in its title is displayed
  test('TC-07 UC-3 search returns matching courses only', async ({ page }) => {
    await page.goto('/?q=Security');
    await expect(page.locator('table.courses tbody tr')).toHaveCount(1);
    await expect(page.locator('table.courses tbody')).toContainText('Security');
  });

// TC-08 | UC-3 Course Search | Alternative Scenario 4a
// steps: Perform a search for a query that yields no matches.
// expected result: "No courses found."
  test('TC-08 UC-3 search with no match', async ({ page }) => {
    await page.goto('/?q=nothing-matches-this');
    await expect(page.getByText('No courses found.')).toBeVisible();
  });

// TC-09 | UC-4 Viewing course reviews | standard scenario
// steps: Open course 1 (SAP401) without logging in.
// expected result: 2 approved reviews from the source data are displayed;
// they are labeled as "Anonymous student," with no author name provided.
  test('TC-09 UC-4 course page shows approved, anonymous reviews', async ({ page }) => {
    await page.goto('/course/1');
    await expect(page.locator('ul.reviews > li.review')).toHaveCount(2);
    await expect(page.locator('ul.reviews')).not.toContainText('michael');
    await expect(page.locator('ul.reviews')).toContainText('Anonymous student');
  });

// TC-10 | UC-5 Submitting a review | alternative scenario 3a
// steps: an unauthorized user clicks "Log in to write a review."
// expected result: redirection to the /login?next=... page, so that the user returns to the course after logging in.
  test('TC-10 UC-5 logged-out user is sent to the login page', async ({ page }) => {
    await page.goto('/course/1');
    await page.getByRole('link', { name: 'Log in' }).last().click();
    await expect(page).toHaveURL(/\/login\?next=/);
  });

// TC-11 and TC-13 | UC-5 submitting a review and UC-6 review moderation | standard scenarios
// steps:
//   1. michael submits a review for course 4 >> status becomes "awaiting moderation"
//   2. a visitor opens the page for course 4 >> the review is not yet displayed (status: "under review")
//   3. a moderator approves the review >> "Review #n approved"
//   4. a visitor opens the page for course 4 again >> the review is now publicly visible
// demonstrates a "secure by default" approach (new reviews are initially under review) and a separation of duties.
  test('TC-11 + TC-13 UC-5/UC-6 review is pending until a moderator approves it', async ({ page }) => {
    // 1. student submits a review
    await login(page, 'michael', 'Michael123!');
    await page.goto('/course/4');
    await page.selectOption('#rating', '4');
    await page.fill('#body', 'Playwright test review');
    await page.click('form.review-form button[type=submit]');
    await expect(page.locator('.notice')).toContainText('waiting for moderation');
    await page.click('button.link'); // log out

    // 2. not visible to the public while pending
    await page.goto('/course/4');
    await expect(page.locator('ul.reviews').first()).not.toContainText('Playwright test review');

    // 3. moderator approves the review
    await login(page, 'moderator', 'Moderator123!');
    await page.goto('/moderation');
    const item = page.locator('li.review', { hasText: 'Playwright test review' });
    await item.getByRole('button', { name: 'Approve' }).click();
    await expect(page.locator('.notice')).toContainText('approved');

    // 4. now visible on the course page
    await page.goto('/course/4');
    await expect(page.locator('ul.reviews').first()).toContainText('Playwright test review');
  });

// TC-12 > UC-6 moderation check > exception E1 (Principle of Least Privilege)
// steps: a user (with the role of student) accesses the /moderation page by entering the URL directly into the address bar.
// expected result: HTTP 403 Forbidden - access is verified on the server side, rather than relying solely on hiding the link in the menu.
  test('TC-12 UC-6 a student cannot open the moderation page', async ({ page }) => {
    await login(page, 'michael', 'Michael123!');
    const response = await page.goto('/moderation');
    expect(response.status()).toBe(403);
  });

// TC-14 | UC-7 eser management | exception E1 (principle of least privilege)
// steps: A moderator navigates directly to the /admin/users page.
// expected result: HTTP 403 forbidden - only administrators are permitted to manage users.
  test('TC-14 UC-7 a moderator cannot open user management', async ({ page }) => {
    await login(page, 'moderator', 'Moderator123!');
    const response = await page.goto('/admin/users');
    expect(response.status()).toBe(403);
  });
});

// =============================================================
// 2 Security tests
// each test performs a real attack. Secure branch: attack blocked = PASS.
// =============================================================
test.describe('Security tests', () => {

// SEC-01 | SQL Injection (UNION) in course search | OWASP A05: Injection
// attack: closing the string within a LIKE operator and appending a "UNION SELECT ... FROM users" construct;
// the "/*" symbol comments out the remainder of the original query.
// expected result (secure version): a parameterized query treats the input data as plain text,
// ensuring that user email addresses or passwords are not displayed on the page.
  test('SEC-01 SQL injection in search does not return user data', async ({ page }) => {
    await page.goto('/?q=' + encodeURIComponent("%' UNION SELECT id, username, email, password_hash, role, 0, 0 FROM users/*"));
    await expect(page.locator('body')).not.toContainText('admin@coursecritic.local');
  });

// SEC-02 | Authentication bypass via SQL injection during login | OWASP A05: Injection
// atack: The username "admin'--" turns the password check into a comment.
// expected result (secure): The login attempt fails; the user is not logged in.
  test('SEC-02 SQL injection cannot bypass the login', async ({ page }) => {
    await login(page, "admin'--", 'anything');
    await expect(page.locator('.error')).toBeVisible();
    await expect(page.locator('.who')).toHaveCount(0);
  });

// SEC-03 | Reflected XSS in a search query | OWASP A05: Injection
// attack: using a <script> tag within the ?q= parameter to trigger the alert() function.
// expected result (secure): no dialog box appears (thanks to output encoding and a Content-Security-Policy),
// and the <script> tag is rendered as plain, harmless text.
  test('SEC-03 reflected XSS in search is not executed', async ({ page }) => {
    const dialogs = watchDialogs(page);
    await page.goto('/?q=' + encodeURIComponent('<script>alert(document.domain)</script>'));
    await page.waitForTimeout(500); // give any injected script time to run
    expect(dialogs, 'a JavaScript dialog appeared - XSS was executed').toHaveLength(0);
    await expect(page.locator('.results-for')).toContainText('<script>');
  });

// SEC-04 | Stored XSS in a review | OWASP A05: Injection
// attack: Alice submits a review containing <img onerror=alert(1)>;
// the payload is stored in the database and subsequently displayed to a moderator.
// expected result (secure): No dialog box appears in the moderator's browser; the tag is rendered as plain text.
  test('SEC-04 stored XSS in a review is not executed for the moderator', async ({ page }) => {
    const dialogs = watchDialogs(page);
    // attacker (student) stores the payload
    await login(page, 'michael', 'Michael123!');
    await page.goto('/course/2');
    await page.selectOption('#rating', '1');
    await page.fill('#body', 'XSS test <img src=x onerror="alert(1)">');
    await page.click('form.review-form button[type=submit]');
    await page.click('button.link'); // log out
    // victim (moderator) opens the moderation queue
    await login(page, 'moderator', 'Moderator123!');
    await page.goto('/moderation');
    await page.waitForTimeout(500);
    expect(dialogs, 'a JavaScript dialog appeared - XSS was executed').toHaveLength(0);
    await expect(page.locator('body')).toContainText('<img src=x onerror=');
  });

// SEC-05 | DOM-based XSS in the URL fragment (#highlight=) | OWASP A05: Injection
// attack: The payload is located in the part of the URL following the "#" symbol 
// this portion is never sent to the server; it is read only by 
// the JavaScript code running in the browser (in the file public/js/course.js)
// expected behavior (secure version): the textContent property renders 
// the content as plain text, so no dialog box appears
  test('SEC-05 DOM-based XSS in the URL fragment is not executed', async ({ page }) => {
    const dialogs = watchDialogs(page);
    await page.goto('/course/1#highlight=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
    await page.waitForTimeout(500);
    expect(dialogs, 'a JavaScript dialog appeared - XSS was executed').toHaveLength(0);
    await expect(page.locator('#highlight-banner')).toContainText('<img');
  });

// SEC-06 | Cross-Site Request Forgery (CSRF) | OWASP CSRF Prevention Cheat Sheet
// attack: sending a POST request directly, without the hidden _csrf token —
// just as a form on an attacker's website might do.
// expected result (secure scenario): HTTP 403 — the request is rejected (and logged).
  test('SEC-06 a form sent without a CSRF token is rejected', async ({ request }) => {
    const response = await request.post('/login', { form: { username: 'andrei', password: 'Andrei123!' } });
    expect(response.status()).toBe(403);
  });

// SEC-07 | Exposure of sensitive data in JSON API | OWASP A01 / A04
// atack: accessing /api/courses/1/reviews to determine who left anonymous reviews
// expected result (secure scenario): the response contains neither 
// an email address nor a user identifier (user_id)
  test('SEC-07 the reviews API does not expose author data', async ({ request }) => {
    const reviews = await (await request.get('/api/courses/1/reviews')).json();
    for (const r of reviews) {
      expect(r).not.toHaveProperty('email');
      expect(r).not.toHaveProperty('user_id');
    }
  });

// SEC-08 | Security headers (helmet) and session cookie flags
// Verification of the login page HTTP response:
//   content Security-Policy - only scripts from the current site are allowed (additional protection against XSS)
//   X-Frame Options: Deny - prevents the use of iframes (protection against clickjacking)
//   X-Content Type Options: nosniff - prevents MIME type sniffing
//   absence of X-Powered by - does not reveal information about the use of express
//   cookie 'cc.sid': HttpOnly and SameSite=Lax - inaccessible to JavaScript, not sent with cross site requests
  test('SEC-08 security headers and cookie flags are set', async ({ page }) => {
    const response = await page.goto('/login');
    const h = response.headers();
    expect(h['content-security-policy']).toContain("script-src 'self'");
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-powered-by']).toBeUndefined();
    const cookie = (await page.context().cookies()).find((c) => c.name === 'cc.sid');
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('Lax');
  });

// TC-06 / SEC-09 | UC-2, exception 3b — account lockout (protection against brute-force password attacks)
// attack: 5 incorrect passwords for user 'andrei', followed by the correct password.
// expected result (secure): The account is locked for 15 minutes, causing even the correct password
// to be rejected; an 'ACCOUNT_LOCKED' event is logged, and an alert (ALERT) is triggered.
  test('TC-06 SEC-09 account is locked after 5 failed logins', async ({ page }) => {
    for (let i = 0; i < 5; i++) await login(page, 'andrei', 'wrong-password');
    await login(page, 'andrei', 'Andrei123!');
    await expect(page.locator('.error')).toContainText('temporarily locked');
  });
});