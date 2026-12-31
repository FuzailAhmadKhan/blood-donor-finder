const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'blood_donor.db');
const db = new sqlite3.Database(dbPath);

// Helper to generate dates relative to today (YYYY-MM-DD)
function daysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');

  // 1. Donors Table
  db.run(`
    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      blood_group TEXT NOT NULL CHECK(blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
      city TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      last_donation_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Blood Requests & Consent Table
  db.run(`
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_id INTEGER NOT NULL,
      requester_name TEXT NOT NULL,
      requester_phone TEXT NOT NULL,
      required_blood_group TEXT NOT NULL,
      hospital_note TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','DECLINED')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      responded_at DATETIME,
      FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE
    )
  `);

  // Seed dummy donors & requests only if database is empty
  db.get('SELECT COUNT(*) AS count FROM donors', (err, row) => {
    if (err || row.count > 0) return;

    const sampleDonors = [
      // Delhi
      ['Aarav Sharma', 'O-', 'Delhi', '+91-98101-11223', daysAgo(140)],
      ['Priya Verma', 'A+', 'Delhi', '+91-98102-33445', daysAgo(110)],
      ['Rohan Mehta', 'A-', 'Delhi', '+91-98103-55667', daysAgo(25)],      // Cooldown (65 days left)
      ['Ananya Gupta', 'O+', 'Delhi', '+91-98104-77889', null],            // First-time donor
      ['Siddharth Rao', 'B+', 'Delhi', '+91-98105-99001', daysAgo(195)],
      ['Zoya Khan', 'AB-', 'Delhi', '+91-98106-22334', daysAgo(10)],       // Cooldown (80 days left)

      // Agra
      ['Sneha Patel', 'B-', 'Agra', '+91-98370-11221', daysAgo(130)],
      ['Arjun Yadav', 'O+', 'Agra', '+91-98371-33442', daysAgo(200)],
      ['Neha Agarwal', 'A+', 'Agra', '+91-98372-55663', daysAgo(15)],      // Cooldown (75 days left)
      ['Farhan Ali', 'O-', 'Agra', '+91-98373-77884', null],               // First-time donor
      ['Ritika Bansal', 'AB+', 'Agra', '+91-98374-99005', daysAgo(125)],

      // Mumbai
      ['Kabir Singh', 'B+', 'Mumbai', '+91-98201-22334', daysAgo(180)],
      ['Meera Nair', 'O-', 'Mumbai', '+91-98202-44556', daysAgo(95)],
      ['Vikram Joshi', 'AB+', 'Mumbai', '+91-98203-66778', daysAgo(40)],   // Cooldown (50 days left)
      ['Ishita Desai', 'A-', 'Mumbai', '+91-98204-88990', daysAgo(160)],

      // Bangalore
      ['Karthik Menon', 'O+', 'Bangalore', '+91-98450-12345', daysAgo(150)],
      ['Divya Krishnan', 'B-', 'Bangalore', '+91-98451-67890', null],      // First-time donor
      ['Rahul Kulkarni', 'A+', 'Bangalore', '+91-98452-54321', daysAgo(5)] // Cooldown (85 days left)
    ];

    const donorStmt = db.prepare(
      'INSERT INTO donors (full_name, blood_group, city, phone_number, last_donation_date) VALUES (?, ?, ?, ?, ?)'
    );
    sampleDonors.forEach((d) => donorStmt.run(d));
    donorStmt.finalize(() => {
      // Seed sample requests (Donor IDs match the 1-based insertion order above)
      const sampleRequests = [
        [1, 'Amitabh Sen', '+91-99100-44551', 'A+', 'Needed at AIIMS Delhi Emergency', 'PENDING'],
        [2, 'Kiran Malhotra', '+91-99100-88772', 'A+', 'Apollo Hospital, Ward 4B', 'PENDING'],
        [6, 'Pooja Tiwari', '+91-99100-33229', 'AB-', 'Max Super Speciality Hospital', 'ACCEPTED'],
        [7, 'Deepak Chauhan', '+91-99270-55661', 'B+', 'SN Medical College, Agra', 'DECLINED']
      ];

      const reqStmt = db.prepare(
        'INSERT INTO requests (donor_id, requester_name, requester_phone, required_blood_group, hospital_note, status) VALUES (?, ?, ?, ?, ?, ?)'
      );
      sampleRequests.forEach((r) => reqStmt.run(r));
      reqStmt.finalize();

      console.log('Database seeded with 18 dummy donors and 4 sample requests.');
    });
  });
});

module.exports = db;