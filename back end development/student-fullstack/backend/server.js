// import express from "express";
// import pool from "./config/database.js";

// const app = express();
// app.use(express.json());

// app.get("/",(req, res) => {
//     res.send("students api is working");

// });

// app.get("/api/students", async (req,res) => {
//     try {
//         const result = await pool.query("SELECT * FROM project_students");
//         res.status(200).json(result.rows);

//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).json({message: "internal server error"});
//     }
// });

// app.get("/api/courses", async (req, res) => {
//     try {
//         const result = await pool.query("SELECT * FROM project_courses");
//         res.status(200).json(result.rows);
//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).json({message: "internal server error"});
//     }
// });

// const PORT = process.env.PORT || 3000;
// app.listen(PORT, () => {
//     console.log(`Server is running on port ${PORT}`);
// });


import express from "express";
import pool from "./config/database.js"; // உங்கள் folder-ல் ./config/database.js இருந்தால் அதையே வையுங்கள்

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
    res.send("students api is working");
});

// 1. எல்லா மாணவர்களையும் எடுக்கும் GET route
app.get("/api/students", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM project_students");
        res.status(200).json(result.rows);
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: "internal server error" });
    }
});

// 2. புதிய மாணவரைச் சேர்க்கும் POST route
app.post("/api/students", async (req, res) => {
    try {
        const { student_id, student_name, age, email, course_id, status } = req.body;

        const result = await pool.query(
            `INSERT INTO project_students (student_id, student_name, age, email, course_id, status)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [student_id, student_name, age, email, course_id, status || "active"]
        );

        res.status(201).json({
            message: "Student added successfully",
            student: result.rows[0]
        });
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: error.message });
    }
});

// 3. Courses எடுக்கும் GET route
app.get("/api/courses", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM project_courses");
        res.status(200).json(result.rows);
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: "internal server error" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});