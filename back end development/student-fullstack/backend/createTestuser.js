import pool from "./config/database.js";
import bcrypt from "bcryptjs";

async function createUser(){
    try{
        const email="admin@gmail.com";
        const password ="admin1234";

        const hashedPassword =await bcrypt.hash(password,10);

    await pool.query(
        `INSERT INTO project_users
        (email,password_hash)
        VALUES ($1,$2)
        ON CONFLICT(email) DO NOTHING`,
        [email,hashedPassword]
    );

    console.log("test user created or already exists");

    }

 catch (error) {
console.log(error.message);

 }

 finally {
    await pool.end();
 }
}

createUser();