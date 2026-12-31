# blood-donor-finder
# 🩸 Blood Donor Finder (Lifelink by Fuzail)

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-red.svg?style=for-the-badge)

A full-stack web application that connects blood recipients with eligible, compatible donors while protecting donor privacy through a consent-based contact reveal system.

---
<img width="1917" height="707" alt="image" src="https://github.com/user-attachments/assets/c3553ffd-6fd0-4b04-b55a-f0e67a81031d" />

## ✨ Key Features

- **Donor Registration:** Register donors with their blood group, city, contact details, and last donation date.
- **ABO & Rh-Compatible Search:** Filter available donors by city and automatically match medically compatible blood groups (ABO/Rh rules).
- **90-Day Eligibility Rule:** Automatically excludes donors who have donated within the last 90 days to ensure safe donation intervals.
- **Privacy-First Request & Consent Workflow:** Donor phone numbers remain hidden by default and are only revealed once a donor explicitly accepts a blood request.
- **Persistent Database:** Stores donor profiles, donation history, and request statuses locally using SQLite.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, Tailwind CSS, JavaScript |
| **Backend** | Node.js, Express.js |
| **Database** | SQLite (`blood_donor.db`) |

---
## 🧬 ABO & Rh Compatibility Matrix

The search engine uses standard red blood cell compatibility rules to match recipients with valid donors:

| Recipient Blood Group | Compatible Donor Blood Groups |
| :--- | :--- |
| **O-** | `O-` |
| **O+** | `O-`, `O+` |
| **A-** | `O-`, `A-` |
| **A+** | `O-`, `O+`, `A-`, `A+` |
| **B-** | `O-`, `B-` |
| **B+** | `O-`, `O+`, `B-`, `B+` |
| **AB-** | `O-`, `A-`, `B-`, `AB-` |
| **AB+** *(Universal Recipient)* | `O-`, `O+`, `A-`, `A+`, `B-`, `B+`, `AB-`, `AB+` |
## 📁 Project Structure

```text
Blood-donor-finder/
├── database.js        # SQLite database connection and schema setup
├── server.js          # Express server and API routes
├── package.json       # Project metadata and dependencies
├── public/            # Frontend files (index.html, CSS, JS)
├── .gitignore         # Ignored files and folders
└── README.md          # Project documentation
