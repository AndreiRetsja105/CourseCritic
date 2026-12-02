# CourseCritic

CourseCritic is a web application that allows students to search for college modules and anonymously review them with a rating from 1 to 5. Each review is reviewed by a //moderator// before it is published and user accounts are monitored by a ////administrator///.

this project was created for the Secure Application Programming module to compare a secure and vulnerable implementation of the same application. > ///Warning:// the "insecure" branch is intentionally vulnerable (SQL injection, XSS, sensitive data exposure). Do not run it on anything other than your own computer (localhost).


# branches
branch / purpose / 
|--------------------------------------------------------------------

"main" working baseline application (all use cases, no intentional vulnerabilities, no extra hardening). 

"insecure" : Branched from "main" "secure" forked from "insecure"  

Intentionally insecure: SQL injection, reflected/stored/DOM-based XSS, passwords in plain-text, data leak in API, stack traces, cookie without HttpOnly, no security headers 

All vulnerabilities, logging and monitoring, secure session management, account lockout, rate limiting, security headers (helmet) and CSRF tokens have been addressed.


"secure" was generated from "insecure": The security fixes are exactly displayed by the following command.

```bash    ------------------------------------
git diff insecure..secure
```

# technology

- Node.js 20, Express 5
- EJS templates
- SQLite 3 or (better-sqlite3 library)
- bcryptjs, express-session
- Secure branch only: helmet, csrf-sync, express-rate-limit, winston
- Tests: Playwright, OWASP ZAP, Lighthouse

# requirements

- Node.js (https://nodejs.org/) 20 or later (includes npm)
- Git (https://git-scm.com/)
- A web browser (Chrome, or firefox )


# Installation

```bash    ---------------------------------------
git clone https://github.com/AndreiRetsja105/CourseCritic.git
cd CourseCritic
git checkout secure          # or: main / insecure
npm install

|---------------------------------------------------------
From the example, generate the configuration file ".env" (Git ignores it, ensuring that secrets are never committed):


```bash    ------------------------
# use windows powerShell
Copy-Item .env.example .env

# macOS or Linux
cp .env.example .env
|------------------------------


|-------------------------------------
 variable / meaning / default / 
|---------------------------------------
 "PORT" the port of the web server is "3000" 
 "SESSION_SECRET" secret used to sign the session cookie. Change it to a long random string 
 "change-me-..." 
 "DB_PATH" the path of the SQLite database file  "./data/coursecritic.sqlite"
 "NODE_ENV"  "development" or "production" (in production the session cookie gets the Secure flag) 
 "development" 
|-------------------------------------------
```

# running the application

```bash      -----------------------------
npm run seed     # create the database and load the demo data (run again at any time to reset it)
npm start        # start the server
|-----------------------------------------

you need to open http://localhost:3000 in the browser.

for development, "npm run dev" restarts the server automatically when a file changes
```

# Demo accounts

 username / password | role /
|---------------------------------------------
 username: admin / password: Admin123! / role: Administrator 
 username: moderator / password: Moderator123! / role: Moderator 
 username: andrei / password: Andrei123! / role: Student 
 username: michael / password: Michael123! / role: Student 
 username: ronan / password: Ronan123! / role: Student 
|--------------------------------------------------------------
these are test accounts for a local demo only


# switching branches

stop the server first press (Ctrl+C), then:
```bash        ---------------------------------
git checkout insecure        # or secure / main
npm install                  # the secure branch has extra packages
npm run seed                 # reset the all database for this branch
npm start
|-----------------------------------------------------

The code is only read by the server at startup, so you have to restart it after changing branches.
```

# features (use cases)

 use case / who / description /
|---------------------------------------------
UC-1 Register / visitor / create a student account 
UC-2 Log in / log out / user / sign in with username and password 
UC-3 Search courses / anyone / search by title, code or lecturer 
UC-4 View reviews / anyone / see a course with its approved, anonymous reviews 
UC-5 Submit review / student / rating 1-5 and text; the review is "pending" until moderated 
UC-6 Moderate reviews / moderator / approve or reject pending reviews (not their own) 
UC-7 Manage users / admin / change roles and delete users (not their own account) 
|-------------------------------------------------------------------
a small JSON API is available at "/api/courses/:id/reviews"


# testing

# Playwright (end-to-end functional and security tests)

The tests are in the "insecure" and "secure" branches. The first time, install the browser:

```bash         ------------------------
npx playwright install chromium
|--------------------------------------------

Run the tests (Playwright launches its own copy of the app on port 3100, with a separate test database, so the development database is not modified):

```bash    ---------------------
npx playwright test
npx playwright show-report
|------------------------------

|------------------------------
Expected results:  
secure 20 / 20 passed   
insecure 9 passed and 11 failed (the security tests fail because the attacks succeed).
|-----------------------------
```

# ZAP OWASP

Start the app, open ZAP, select Automated Scan, insert "http://localhost:3000" and press Attack. start the app. For each branch, create a new ZAP session (File > New Session).


# Lighthouse

Open the app in a Chrome Incognito window, hit F12, open the - Open the Lighthouse tab and run - Analyze page load (Desktop)

```bash     -------------
npm audit --omit=dev
|------------------------
```
# Security logging (secure branch)

Security events (logins, failed logins, account lockouts, CSRF rejections, access denied, moderation and admin actions, errors) are written to "logs/security.log" and to the "audit_log" table. Five failed logins from a single IP address in 15 minutes will generate a "ALERT: possible brute-force attack" record.

# Project structure

|-------------------------------------------------------
db/          schema.sql (database tables)
public/      CSS and browser JavaScript
scripts/     seed.js (demo data)
src/         app.js, db.js, logger.js (secure), routes/, middleware/
tests/e2e/   Playwright tests
views/       EJS templates
|-------------------------------------------------------


# Project planning

Work was planned with GitHub Issues (#1-#30) and a GitHub Project board (Todo / In Progress / Done). Each commit references the issue it implements.

# Author

Andrei Retsja (x23204834), National College of Ireland, 2026.