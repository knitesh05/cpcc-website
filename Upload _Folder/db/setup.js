const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
require("dotenv").config();

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env and configure PostgreSQL.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
  await pool.end();
  console.log("Database schema created successfully.");
})().catch(async (error) => {
  console.error("Database setup failed:", error.message);
  await pool.end();
  process.exit(1);
});
