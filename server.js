const express = require('express');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ABO/Rh Compatibility Map: Recipient -> Compatible Donor Blood Groups
const COMPATIBLE_DONORS = {
  'O-':  ['O-'],
  'O+':  ['O-', 'O+'],
  'A-':  ['O-', 'A-'],
  'A+':  ['O-', 'O+', 'A-', 'A+'],
  'B-':  ['O-', 'B-'],
  'B+':  ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
};

function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().split('T')[0];
}

// 1. Register a new donor
app.post('/api/donors', (req, res) => {
  const { full_name, blood_group, city, phone_number, last_donation_date } = req.body;

  if (!full_name || !blood_group || !city || !phone_number) {
    return res.status(400).json({ error: 'All required fields must be filled.' });
  }
  if (!COMPATIBLE_DONORS[blood_group]) {
    return res.status(400).json({ error: 'Invalid blood group.' });
  }

  const sql = `
    INSERT INTO donors (full_name, blood_group, city, phone_number, last_donation_date)
    VALUES (?, ?, ?, ?, ?)
  `;
  db.run(
    sql,
    [full_name.trim(), blood_group, city.trim(), phone_number.trim(), last_donation_date || null],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to register donor.' });
      res.status(201).json({ id: this.lastID, message: 'Donor registered successfully.' });
    }
  );
});

// 2. Search compatible donors (Splits into eligible vs. 90-day cooldown; NEVER returns phone_number)
app.get('/api/donors/search', (req, res) => {
  const { blood_group, city } = req.query;

  if (!blood_group || !COMPATIBLE_DONORS[blood_group]) {
    return res.status(400).json({ error: 'Please select a valid blood group.' });
  }
  if (!city || !city.trim()) {
    return res.status(400).json({ error: 'Please enter a city.' });
  }

  const allowedGroups = COMPATIBLE_DONORS[blood_group];
  const placeholders = allowedGroups.map(() => '?').join(',');
  const today = getTodayISO();

  const sql = `
    SELECT
      id,
      full_name,
      blood_group,
      city,
      last_donation_date,
      CASE
        WHEN last_donation_date IS NULL OR last_donation_date = '' THEN NULL
        ELSE CAST(julianday(?) - julianday(last_donation_date) AS INTEGER)
      END AS days_since_donation
    FROM donors
    WHERE LOWER(city) = LOWER(?)
      AND blood_group IN (${placeholders})
    ORDER BY (blood_group = ?) DESC, full_name ASC
  `;

  db.all(sql, [today, city.trim(), ...allowedGroups, blood_group], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Search query failed.' });

    const eligible = [];
    const excluded = [];

    rows.forEach((d) => {
      if (d.days_since_donation === null || d.days_since_donation >= 90) {
        eligible.push(d);
      } else {
        const daysRemaining = Math.max(1, 90 - d.days_since_donation);
        excluded.push({ ...d, days_remaining: daysRemaining });
      }
    });

    res.json({
      required_blood_group: blood_group,
      city: city.trim(),
      compatible_groups: allowedGroups,
      donors: eligible,
      excluded_donors: excluded
    });
  });
});

// 3. List all donors (for Donor Inbox switcher - excludes phone numbers)
app.get('/api/donors', (req, res) => {
  db.all(
    'SELECT id, full_name, blood_group, city, last_donation_date FROM donors ORDER BY full_name ASC',
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed to load donors.' });
      res.json(rows);
    }
  );
});

// 4. Send a blood request to a donor
app.post('/api/requests', (req, res) => {
  const { donor_id, requester_name, requester_phone, required_blood_group, hospital_note } = req.body;

  if (!donor_id || !requester_name || !requester_phone || !required_blood_group) {
    return res.status(400).json({ error: 'Missing required request details.' });
  }

  const sql = `
    INSERT INTO requests (donor_id, requester_name, requester_phone, required_blood_group, hospital_note)
    VALUES (?, ?, ?, ?, ?)
  `;
  db.run(
    sql,
    [donor_id, requester_name.trim(), requester_phone.trim(), required_blood_group, hospital_note || ''],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to create request.' });
      res.status(201).json({ id: this.lastID, status: 'PENDING' });
    }
  );
});

// 5. Requester view: list sent requests (reveals donor_phone ONLY when status = 'ACCEPTED')
app.get('/api/requests/sent', (req, res) => {
  const sql = `
    SELECT
      r.id, r.requester_name, r.required_blood_group, r.hospital_note,
      r.status, r.created_at, r.responded_at,
      d.full_name AS donor_name, d.blood_group AS donor_blood_group, d.city AS donor_city,
      CASE WHEN r.status = 'ACCEPTED' THEN d.phone_number ELSE NULL END AS donor_phone
    FROM requests r
    JOIN donors d ON r.donor_id = d.id
    ORDER BY r.created_at DESC
  `;
  db.all(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch requests.' });
    res.json(rows);
  });
});

// 6. Donor Inbox: view incoming requests for a specific donor
app.get('/api/requests/inbox/:donorId', (req, res) => {
  const sql = `
    SELECT id, requester_name, requester_phone, required_blood_group, hospital_note, status, created_at
    FROM requests
    WHERE donor_id = ?
    ORDER BY created_at DESC
  `;
  db.all(sql, [req.params.donorId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch inbox.' });
    res.json(rows);
  });
});

// 7. Donor Consent: Accept or Decline (Accepting automatically triggers the 90-day cooldown!)
app.patch('/api/requests/:id/respond', (req, res) => {
  const { status } = req.body;
  if (!['ACCEPTED', 'DECLINED'].includes(status)) {
    return res.status(400).json({ error: 'Status must be ACCEPTED or DECLINED.' });
  }

  db.get('SELECT donor_id FROM requests WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error.' });
    if (!row) return res.status(404).json({ error: 'Request not found.' });

    db.run(
      'UPDATE requests SET status = ?, responded_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, req.params.id],
      function (updateErr) {
        if (updateErr) return res.status(500).json({ error: 'Failed to update request.' });

        if (status === 'ACCEPTED') {
          const today = getTodayISO();
          db.run(
            'UPDATE donors SET last_donation_date = ? WHERE id = ?',
            [today, row.donor_id],
            (donorErr) => {
              if (donorErr) return res.status(500).json({ error: 'Request accepted, but cooldown update failed.' });
              res.json({ id: req.params.id, status, last_donation_date: today });
            }
          );
        } else {
          res.json({ id: req.params.id, status });
        }
      }
    );
  });
});

app.listen(PORT, () => {
  console.log(`LifeLink Blood Donor Finder running at http://localhost:${PORT}`);
});