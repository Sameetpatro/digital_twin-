import pkg from "pg";
const { Pool } = pkg;

export const pool = new Pool({
  host: "postgres",       
  user: "postgres",
  password: "postgres",
  database: "digital_twin",
  port: 5432
});
