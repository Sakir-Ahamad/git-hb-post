import express from "express";
import pool from "./config/database.js";
import studentRoutes from "./routes/student routes.js";
import courseRoutes from "./routes/courseRoute.js";
import errorhandler from "./middleware/errorhandler.js";
import cors from "cors"
import authRoutes from "./routes/authRoutes.js";
import "dotenv/config";


const app = express();
// cors configration 
app.use(cors({origin:process.env.FRONTEND_URL || "http://localhost:5173"}));
app.use(express.json());
app.use("/api/students", studentRoutes);
app.use("/api/courses",courseRoutes);
app.use("/api/auth",authRoutes);
app.use(errorhandler);



app.get("/",(req, res) => {
    res.send("students api is working");

});
 
// app.get("/api/students", async (req, res) => {
//     res.send("student added successfully");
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



app.get("/api/course", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM project_courses");
        res.status(200).json(result.rows);
    }
    catch (error) {
        console.log(error);
        res.status(500).json({message: "internal server error"});
    }
});

app.use((req,res)=> {
    res.status(404).json({
        message:"api endpoint not found"
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});


