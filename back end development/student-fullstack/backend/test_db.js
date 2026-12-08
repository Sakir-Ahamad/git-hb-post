import pool  from "./config/database.js";

try {
    const result = await pool.query("SELECT * FROM project_students");
    console.log("Data Base Connection Successful");
    console.table(result.rows);

}
catch (error) {
  console.log("Data Base Connection Failed:", error);
}
finally {
    await pool.end();
}

