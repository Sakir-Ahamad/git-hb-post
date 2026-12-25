import { useState } from "react";
function Students(){
    const [students,setStudents]=useState([
        {id:1, name:"kumar",age:20},
        {id:2, name:"ahamad",age:21},
        {id:3, name:"mohemad",age:23}
    ]);

    const[name,setName] =useState ("");
    const[age,setAge]=useState ("");
    
    function addStudent (event){
        event.preventDefault();


        const parsedAge=Number(age);
        
      if(!name.trim() ||
      !Number.isInteger(parsedAge) ||
      parsedAge<16 ||
      parsedAge >35   
    )

    {
    return;
    }
    
    const newStudent ={
        id:crypto.randomUUID(),
        name:name.trim(),
        age:parsedAge
    };

    setStudents((previouseStudents) =>[
        ...previouseStudents,newStudent
    ]);

    setName("");
    setAge("");


    function deleteStudents(id){
        setStudents(previouseStudents=>
            previouseStudents.filter(student =>student.id!==id)
        );

        
    }


  }

  return(
    <div>
        <h1>Student Managment Systerm </h1>
        <form onSubmit={addStudent}>
            <input
            placeholder="Student Name"
            value={name}
            onChange={e=>setName(e.target.value)}
            required />


            <input
            type="number"
            placeholder="Age"
            value={age}
            onChange={e=>setAge(e.target.value)}
            min={16}
            max={35}
            required/>

            <button type="submit">Add Student</button>

            <h2>Student List</h2>
            <table border ="1">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Age</th>
                        <th>Action</th>

                    </tr>
                </thead>

                <tbody>
                    {students.map(student=>(
                        <tr key={student.id}>
                            <td>{student.name}</td>
                            <td>{student.age}</td>
                            <td>
                                <button
                                type="button"
                                 onClick={()=> deleteStudents(student.id)}>Delete</button>

                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </form>
    </div>
  );
}

export default Students;







/*
import { useState } from "react";

function Students() {
  const [students, setStudents] = useState([
    { id: 1, name: "kumar", age: 20 },
    { id: 2, name: "ahamad", age: 21 },
    { id: 3, name: "mohemad", age: 23 },
  ]);

  const [name, setName] = useState("");
  const [age, setAge] = useState("");

  function addStudent(event) {
    event.preventDefault();

    const parsedAge = Number(age);

    if (
      !name.trim() ||
      !Number.isInteger(parsedAge) ||
      parsedAge < 16 ||
      parsedAge > 35
    ) {
      return;
    }

    const newStudent = {
      id: crypto.randomUUID(),
      name: name.trim(),
      age: parsedAge,
    };

    setStudents((previousStudents) => [...previousStudents, newStudent]);

    setName("");
    setAge("");
  }

  function deleteStudents(id) {
    setStudents((previousStudents) =>
      previousStudents.filter((student) => student.id !== id)
    );
  }

  return (
    <div>
      <h1>Student Management System</h1>

      <form onSubmit={addStudent}>
        <input
          placeholder="Student Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input
          type="number"
          placeholder="Age"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          min={16}
          max={35}
          required
        />

        <button type="submit">Add Student</button>
      </form>

      <h2>Student List</h2>
      <table border="1">
        <thead>
          <tr>
            <th>Name</th>
            <th>Age</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {students.map((student) => (
            <tr key={student.id}>
              <td>{student.name}</td>
              <td>{student.age}</td>
              <td>
                <button
                  type="button"
                  onClick={() => deleteStudents(student.id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Students;
*/