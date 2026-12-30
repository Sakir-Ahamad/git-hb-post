import express from "express";
import pool from "../config/database.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";


const router =express.Router();

//Login api 
router.post("/login",async(req ,res)=> {
    try{
        const{email,password}=req.body;
        if(!email || !password){
            return res.status(400).json ({
                message:"Email and password are required"
            });
        }

        //find user by email 

        const result =await pool.query(
            "SELECT * FROM project_users WHERE email=$1",[email]
        );

        if(result.rowCount===0){
            return res.status(401).json ({
                message:"invalid email or password"
            });
        }

        const user=result.rows[0];
        //verify password 

       const isMatch = await bcrypt.compare(password,user.password_hash);

       if(!isMatch) {
        return res.status(401).json ({
        message: "invalid email or password"
        });
    }

    /*res.status(200).json({
        message:"login successfull",
        user:{
            user_id:user.user_id,
            email:user.email
        }
    });
*/


// Create jwt token
const token =jwt.sign(
  {
    user_id:user.user_id,
    email:user.email
  },

  
    process.env.JWT_SECRET,{
     expiresIn:"1h"
    }
);

// send token to frontend 

res.status(200).json({
  message:"Login Successful",
  token:token,
  user:{
    user_id:user.user_id,
    email:user.email
  }
});
}

catch (error) {
    console.log(error.message);
    res.status(500).json({
        message:"server error"
    });
}

});

export default router;
/*import express from "express";
import pool from "../config/database.js"; // .js தேவையென்றால் வையுங்கள்
import bcrypt from "bcryptjs";

const router = express.Router();

// Login API
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    // Email மூலம் user-ஐத் தேடுதல்
    const result = await pool.query(
      "SELECT * FROM project_users WHERE email = $1",
      [email]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const user = result.rows[0];

    // Password சரிபார்த்தல் (comma-separated arguments)
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    return res.status(200).json({
      message: "Login successful",
      user: {
        user_id: user.user_id,
        email: user.email,
      },
    });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({
      message: "Server error",
    });
  }
});

export default router;*/