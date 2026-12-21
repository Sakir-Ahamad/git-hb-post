import express from "express";
import pool from "../config/database.js";
import validatestudent from "../middleware/validatestudent.js";


const router = express.Router();

// get all student
router.get("/students", async (req, res) => {
    const search = req.query.search || "";
    const result =await pool.query
    (`SELECT * FROM project_students
        WHERE student_name ILIKE $1
        ORDER BY  STUDENT_ID`, [`%${search}%`]);

      res.status(200).json(result.rows);

    });


//post a student
router.post ("/",validatestudent, async(req, res) => {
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

// Updaate a student by id
router.put("/:id",validatestudent, async (req, res) => {
    const { id } = req.params;
    const { student_name, age, email, course_id } = req.body;

    const result = await pool.query(
        `UPDATE project_students
        SET student_name = $1, age =$2, email = $3, course_id = $4
        WHERE student_id = $5
        RETURNING *`,
        [student_name, age, email, course_id, id]// sql injection prevention
    );

    if (result.rowsCount === 0) {
         return res.status(404).json({ message: "Student not found"});
    }
    res.status(200).json({
        message: "Student updated successfully",
        student: result.rows[0]
    });
});

// Delete a student by id
router.delete("/:id",validatestudent, async (req, res) => {
    const { id } = req.params;
    const result = await pool.query(
        `DELETE FROM project_students WHERE student_id = $1 RETURNING *`,
        [id]
   );


if (result.rows.Count === 0) {
    return res.status(404).json({ message: "Student not found"});

}

res.status(200).json({
    message: "Student deleted successfully"
});

});

export default router;