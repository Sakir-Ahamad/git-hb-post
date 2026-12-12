import expreess from "express";
import pool from "../config/database.js";

const router = express.Router();

router.get("/students", async (req, res) => {
    const result =await pool.query("SELECT * FROM project_students ORDER BY  STUDENT_ID ");
    res.status(200).json(result.rows);

});

router.post ("/",async(req, res) => {
    const { student_name, age, email,course_id } =req.body;

    const result = await pool.query(
        `INSERT INTO project_students (student_name, age, email, course_id) 
        VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [student_name, age, email, course_id]
    );
    res.status(201).json
    ({
        message: "Student created successfully",
        student: result.rows[0]
    });
});

export default router;