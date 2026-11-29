///// reset database and insert demo users, courses and reviews 
//// usege : npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs')
const db = require('../src/db')

//// Static demo users, their passwords and roles (for testing only)
const users = [
  { username: 'admin',     email: 'admin@coursecritic.local',     password: 'Admin123!',     role: 'admin' },
  { username: 'moderator', email: 'moderator@coursecritic.local', password: 'Moderator123!', role: 'moderator' },
  { username: 'andrei',     email: 'andrei@student.local',          password: 'Andrei123!',     role: 'student' },
  { username: 'michael',       email: 'michael@student.local',            password: 'Michael123!',       role: 'student' },
  { username: 'ronan',       email: 'ronan@student.local',            password: 'Ronan123!',       role: 'student' },
];

//// Demo courses: [code, title, lecturer, department] 
const courses = [
  ['SAP401', 'Secure Application Programming', 'Eugene Mclaughlin',   'Computing'],
  ['NET302', 'Cloud Application Development',  'Giovani Estrada',  'Computing'],
  ['DBS201', 'Final Year Project',             'Frances Sheridan',   'Computing'],
  ['WEB210', 'Governance, Ethics, Security & Sustainability',    'Hicham Rifai',   'Humanities'],
  ['CRY410', 'Advanced Programming',           'Dr. Abdul Razzaq','Computing'],
  ['ETH300', 'Advanced Computer Networks',     'Dr. Mosab Hamdan Mohamed',    'Humanities'],
];

//// everything is performed within a SINGLE transaction: either all data is added, or nothing is added at all.
//// 1. deletion of old data and resetting of Id counters
//// 2. addition of users (passwords are hashed using bcrypt and storing passwords in plain text is strictly avoided)
//// 3. addition of courses and sample reviews (3 aproved, 1 pending -to demonstrate the moderation process)
const reseed = db.transaction(() => {
    db.exec('DELETE FROM audit_log; DELETE FROM reviews; DELETE FROM courses; DELETE FROM users;');
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('users','courses','reviews','audit_log');");

    const insUser = db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)');
    for (const u of users) insUser.run(u.username, u.email, bcrypt.hashSync(u.password, 10), u.role);

    const insCourse = db.prepare('INSERT INTO courses (code, title, lecturer, department) VALUES (?, ?, ?, ?)');
    for (const c of courses) insCourse.run(...c);

    const insReview = db.prepare(
        'INSERT INTO reviews (course_id, user_id, rating, body, status, moderated_by, moderated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    const now = new Date().toISOString();
    insReview.run(1, 3, 5, 'Great module, veripractical labs on OWASP top10.', 'approved', 2, now);
    insReview.run(1, 4, 4, 'Interesting content but the project is a lot of work.', 'approved', 2, now);
    insReview.run(2, 3, 3, 'Good lecture, slides could be clearer.', 'approved', 2, now);
    insReview.run(3, 4, 4, 'SQL practice was really useful.', 'pending', null, null);
});

reseed();
console.log('Database seeded. Demo accounts:');
for (const u of users) console.log(` ${u.role.padEnd(9)} ${u.username} / ${u.password}`);