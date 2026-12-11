import expreess from "express";
import pool from "../config/database.js";

const router = express.Router();

router.get("/students", async (req, res) => {
    const result =await pool.query("SELECT * FROM project_students");
    res.status(200).json(result.rows);

});

export default router;