// //Java Script 

// import express from "express";
// import cors from "cors";
// import pool from "./database.js";

// const app = express();
// const PORT = process.env.PORT || 3000;

// //Middleware
// app.use(cors());
// app.use(express.json());

// //get all students
// app.get("/api/students", async (req, res) => {
//     try {
//        const result = await pool.query("SELECT * FROM student_assgment ORDER BY id ASC") 
//        res.json (result.rows);
//     }

//     catch (err) {
//     res.status(500).json ({ error: "database not connected"});    
//     }
// });

// //post create student
// app.post("/api/students", async (req, res) => {
//     const { name, email, course,status, age } = req.body;
//     try {
//         const result = await pool.query(
//             'INSERT INTO student_assgment (name, email, course, status, age) VALUES ($1, $2, $3, $4, $5) RETURNING *',
//             [name, email, course, status || "Active", age]
//         );
//         res.status(201).json(result.rows[0]);
//     } catch (err) {
//         res.status(500).json({ error: "Failed to create student" });
//     }
// });

// // app.listen(PORT, () => {
// //     console.log('Server is running on http://localhost:${PORT}');
// // });

// // localhost port
// app.listen(3000, () => {
//     console.log("Server running on port 3000");
// });







//Java Script

import express from "express";
import cors from "cors";
import pool from "./database.js";

const app = express();
const PORT = process.env.PORT || 3000;

//Middleware
app.use(cors());
app.use(express.json());

//get all students
app.get("/api/students", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM student_assgment ORDER BY id ASC");
        res.json(result.rows);
    } catch (err) {
        console.error("DB Error:", err.message);
        res.status(500).json({ error: err.message });
    }
});

//post create student
app.post("/api/students", async (req, res) => {
    const { name, email, course, status, age } = req.body;
    try {
        const result = await pool.query(
            "INSERT INTO student_assgment (name, email, course, status, age) VALUES ($1, $2, $3, $4, $5) RETURNING *",
            [name, email, course, status || "Active", age]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("POST Error:", err.message);
        res.status(500).json({ error: "Failed to create student" });
    }
});

// localhost port
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});