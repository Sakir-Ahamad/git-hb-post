/*import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <section id="center">
        <div className="hero">
          <img src={heroImg} className="base" width="170" height="179" alt="" />
          <img src={reactLogo} className="framework" alt="React logo" />
          <img src={viteLogo} className="vite" alt="Vite logo" />
        </div>
        <div>
          <h1>Get started</h1>
          <p>
            Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
          </p>
        </div>
        <button
          type="button"
          className="counter"
          onClick={() => setCount((count) => count + 1)}
        >
          Count is {count}
        </button>
      </section>

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="docs">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#documentation-icon"></use>
          </svg>
          <h2>Documentation</h2>
          <p>Your questions, answered</p>
          <ul>
            <li>
              <a href="https://vite.dev/" target="_blank">
                <img className="logo" src={viteLogo} alt="" />
                Explore Vite
              </a>
            </li>
            <li>
              <a href="https://react.dev/" target="_blank">
                <img className="button-icon" src={reactLogo} alt="" />
                Learn more
              </a>
            </li>
          </ul>
        </div>
        <div id="social">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#social-icon"></use>
          </svg>
          <h2>Connect with us</h2>
          <p>Join the Vite community</p>
          <ul>
            <li>
              <a href="https://github.com/vitejs/vite" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#github-icon"></use>
                </svg>
                GitHub
              </a>
            </li>
            <li>
              <a href="https://chat.vite.dev/" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#discord-icon"></use>
                </svg>
                Discord
              </a>
            </li>
            <li>
              <a href="https://x.com/vite_js" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#x-icon"></use>
                </svg>
                X.com
              </a>
            </li>
            <li>
              <a href="https://bsky.app/profile/vite.dev" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#bluesky-icon"></use>
                </svg>
                Bluesky
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
*/

//import { useState } from "react";

/*function app() {
  const name ="raja";
  const age ="22";


  return (
    <div>
      <h1>Student Manajment Systerm </h1>
      <h2>Welcome [name]</h2>
      <p>Age:[age]</p>

    </div>

  );
  
};
*/

/*import Navbar from "./components/navbar.jsx";

function App () {
  return(
    <div>
      <Navbar/>
      <h1>Dash_Board </h1>
      <p>Welcome_To_Our_Application </p>
    </div>
  );
}
*/

// import studentCard from "./components/studentCard.jsx";
// function App (){
//   return(
//     <>
//     <studentCard
   
//     name="raja"
//     agege={18}
//     course="SE"
//     />
    

//     <studentCard
//     name="kumar"
//     age={20}
//     course="SFT"
//     />
//     </>
//   );
// }


// export default App;

/*import StudentCard from "./components/studentCard.jsx";

function App() {
  return (
    <>
      <StudentCard name="raja" age={18} course="ETC" />
      <StudentCard name="kumar" age={20} course="SFT" />
      <StudentCard name="kamala" age={23} course="ICT" />
    </>
  );
}

export default App;
*/

/*import { useState } from "react";

function App() {
 const [count,setcount] =useState(0);

 return(
  <>
  <h1>Count :{count}</h1>
  <button onClick={() => setcount(c=>c+1)}> Increase </button>

  <button onClick={()=> setcount(c=>c-1)}> Descrease </button>

  <button onClick={()=> setcount(0)}> Resert </button>
  </>
 );
}

export default App;

*/

/*function App()
{
  function handleclick()
  {
    alert("Button Clicked!");

  }

  return(
  <button onClick={handleclick}> Click Me </button>
  );
}

export default App;
*/

/*function App()
{
  function handlewelcome()
  {
    alert("Welcome student!");

  }

   function handlethankyou()
  {
    alert("Thankyou!");

  }

  return(
    <>
     <button onClick={handlewelcome}> Welcome </button>
     <button onClick={handlethankyou}> Thank You </button>
    </>
 );
}

 export default App;
*/

 
// function App()
// {
//   function handleclick()
//   {
//     alert("Thank You!");

//   }

//   return(
//   <button onClick={handleclick}> Thank You </button>
//   );
// }

// export default App;

// import { useState } from "react";
// function App () {
//   const[isLoggedIn,setIsLoggedIn]=useState(false);

//   return(
//    <>
//    {
//     isLoggedIn? (
//       <h1> WelCome To DashBoard </h1>
//     ) :

//     (<h1>Please Login </h1>)
     
//   }  

//   <button onClick={()=> setIsLoggedIn (v=> !v)}> { isLoggedIn?  "logout" : "Login"} </button> 
//    </>


//   );
// } 



 

 //student list creation
/*
 function App (){
  const students=[
    {id:10, name:"Sakir"},
     {id:11, name:"Ahamad"},
      {id:12, name:"Sanha"}
  ];

  return (
    <>
    <h1>Student List </h1>
    {students.map(student =>(<p key={student.id}>{student.name}</p>))}
    </>
  );
}
export default App;

*/

//controlled componet 

/*import { useState } from "react";

function App(){
  const[name,setName]=useState("");

  function handlesubmit (event){
    event.preventDefault();
    alert(`student name:${name}`);

  }

  
    return(
      <form onSubmit={handlesubmit}>
        <label>Student Name</label>
        <input type="text"
        value={name}
        onChange={event=>setName ( event.target.value)}
        required/>

        <button type="Submit">
          Submit 
        </button>
      </form>
    );
  
}

export default App;

*/

//react router  -- fINAL PROJECT
import { Routes,Route,Link} from "react-router"
import Students from "./pages/students.jsx";
import Login from "./pages/login.jsx";


const API_URL=import.meta.env.VITE_API_URL;


function Home () {
  return <h1>This is Home Page </h1>;

}

function Student () {
  return <h1>This Is Student Page</h1>;

}



function About () {
  return <h1>This Is About Page </h1>;

}

function Service (){
  return <h1>This Is Service Page </h1>;

}

function App () {
  return(
    <>
    <nav>
      <Link to ="/" >Home </Link>
      {"|"}
      
     <Link to="/students">Students</Link> 
      {"|"}

      <Link to ="/about" >About </Link>
      {"|"}
      
      <Link to ="/login" >Login </Link>
      {"|"}

      <Link to ="/service" >Service </Link>
      {"|"}

    </nav>
    <p>Backend API:{API_URL}</p>
    <Routes>
      <Route path="/" element ={<Home/>}/>

      <Route path="/students" element ={<Student/>}/>

      <Route path ="/about" element ={<About/>}/>

      <Route path ="/login" element ={<Login/>}/>

      <Route path ="/service" element ={<Service/>}/>

    </Routes>
    </>
  );
}

export default App;


//mini project
/*import Students from "./pages/students.jsx";

function App() {
  return(
    <Students />

  );
}

export default App;
*/