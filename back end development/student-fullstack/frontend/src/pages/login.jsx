import { useState } from "react";
import apiRequest from "../service/api";


function Login(){
    const [email,setEmail] =useState("");
    const [password,setPassword] =useState("");



    async function handleLogin(event){
        event.preventDefault();

        try{
            const data=await apiRequest(
                "/auth/login",{method :"POST",
                  headers:{"Content-Type":"application/json"},


                body:JSON.stringify({
                    email:email,
                    password:password
                }),

                
                
         } );

            alert(data.message);
            console.log (data.user);
            localStorage.setItem("token",data.token);
        }

    catch(error) {
        alert(error.message);

    }

    }
        
    



    /*function handleLogin(event) {
        event.preventDefault();

        console.log ("Email,email");
        console.log("Password,password");

    
    }*/
    
    return(
            <div>
                <h1>Student Management Login </h1>

                <form onSubmit={handleLogin}>
                    <input 
                    type="email"
                    placeholder="Enter Email"
                    value={email}
                    onChange={(e)=>setEmail(e.target.value)}
                    required />

                    <br /> <br />

                    <input
                    type="password"
                    placeholder="Enter Password"
                    value={password}
                    onChange={(e)=>setPassword(e.target.value)}
                    required />

                     <br /> <br />

                     <button type="Submit">Login</button>
                </form>
            </div>
        );
    
}

export default Login;



