// db.js
import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/meddb';

const pool = new Pool({
  connectionString,
  // барои local бо TLS false; дар Render/Heroku DATABASE_URL-ро истифода баред
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

export default pool;