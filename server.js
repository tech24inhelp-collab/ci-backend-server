require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const nodemailer = require("nodemailer");

const app = express();

// ✅ allow your Vercel site to call this backend
app.use(cors({
  origin: [
    "http://localhost:3000",
    "http://localhost:5173",
    "https://1st-website-brown.vercel.app" // your current Vercel URL
  ],
  methods: ["GET", "POST"],
  credentials: false
}));
app.use(express.json());

let db;

function getDb() {
  if (!db) {
    db = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10
    });
  }
  return db;
}


function getMailer() {
  return nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT || 587),
    secure: false,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS
    }
  });
}

// ✅ Home route (so / doesn't show "Cannot GET /")
app.get("/", (req, res) => {
  res.send("Backend is running ✅");
});

// ✅ Health check
app.get("/api/health", (req, res) => res.json({ ok: true }));

// ✅ Contact form
app.post("/api/contact", async (req, res) => {
  try {
    const { fullName, phone, email, lookingFor, message } = req.body;

    if (!fullName || !phone || !email || !lookingFor) {
      return res.status(400).json({ ok: false, error: "Missing required fields" });
    }

    const db = getDb();
    await db.execute(
      `INSERT INTO contact_messages (full_name, phone, email, looking_for, message)
       VALUES (?, ?, ?, ?, ?)`,
      [fullName, phone, email, lookingFor, message || ""]
    );

    // send email
    const mailer = getMailer();
    await mailer.sendMail({
      from: process.env.MAIL_FROM,
      to: process.env.MAIL_TO,
      subject: `New Contact: ${fullName} (${lookingFor})`,
      text:
`Name: ${fullName}
Phone: ${phone}
Email: ${email}
Looking For: ${lookingFor}

Message:
${message || "-"}`
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

// ✅ Job application (use later in Job Listing form)
app.post("/api/apply", async (req, res) => {
  try {
    const { fullName, phone, email, jobType, jobId, message } = req.body;

    if (!fullName || !phone || !email || !jobType) {
      return res.status(400).json({ ok: false, error: "Missing required fields" });
    }

    const db = getDb();
    await db.execute(
      `INSERT INTO job_applications (full_name, phone, email, job_type, job_id, message)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fullName, phone, email, jobType, jobId || null, message || ""]
    );

    const mailer = getMailer();
    await mailer.sendMail({
      from: process.env.MAIL_FROM,
      to: process.env.MAIL_TO,
      subject: `New Job Application: ${fullName} (${jobType})`,
      text:
`Name: ${fullName}
Phone: ${phone}
Email: ${email}
Job Type: ${jobType}
Job ID: ${jobId || "-"}

Message:
${message || "-"}`
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: "Server error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log("Server running on port", PORT);
});
