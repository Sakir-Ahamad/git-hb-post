import express from "express";
import pool from "../config/database.js";

const router = express.Router();

// Get all courses
router.get("/", async (req, res) => {
    const result = await pool.query
    ("SELECT * FROM project_courses ORDER BY course_id")
    res.status(200).json(result.rows);


});

export default router;