import express from "express";
import pool from "../config/database.js";

const router = express.Router();

// Get all courses
router.get("/", async (req, res) => {
    const result = await pool.query
    ("SELECT * FROM project_courses ORDER BY course_id")
    res.status(200).json(result.rows);


});

//course table create

router.post ("/",async(req, res) => {
    const {course_id , course_name, duration } =req.body;

    const result = await pool.query(
        `INSERT INTO project_courses (course_id,course_name, duration) 
        VALUES ($1, $2, $3 )
         RETURNING *`,
        [course_id,course_name , duration  ]
    );
    res.status(201).json
    ({
        message: "course table created successfully",
        course: result.rows[0]
    });
});

// Updaate a course by id
router.put("/:id", async (req, res) => {
    const { id } = req.params;
    const {  course_id, course_name, duration } = req.body;

    const result = await pool.query(
        `UPDATE project_courses
        SET course_id = $1,
         course_name = $2, 
         duration = $3 
        WHERE course_id = $4
        RETURNING *`,
        [course_id, course_name, duration, id]// sql injection prevention
    );

    if (result.rowsCount === 0) {
         return res.status(404).json({ message: "Course not found"});
    }
    res.status(200).json({
        message: "Course updated successfully",
        course: result.rows[0]
    });

});


// Delete a course by id
router.delete("/:id", async (req, res) => {
    const { id } = req.params;
    const result = await pool.query(
        `DELETE FROM project_courses WHERE course_id = $1 RETURNING *`,
        [id]
   );


if (result.rowsCount === 0) {
    return res.status(404).json({ message: "Course not found"});

}

res.status(200).json({
    message: "Course deleted successfully"
});

});



export default router;