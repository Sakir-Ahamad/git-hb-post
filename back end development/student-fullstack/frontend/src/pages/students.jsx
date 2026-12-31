import { useState, useEffect } from "react";
import apiRequest from "../service/api.js";
function Students(){
    const [students,setStudents]=useState([
        /*{id:1, name:"kumar",age:20},
        {id:2, name:"ahamad",age:21},
        {id:3, name:"mohemad",age:23}*/
    ]);

    const[name,setName] =useState ("");
    const[age,setAge]=useState ("");
    
/*async function getStudents() {
    try {
        const data =await apiRequest("students");
        console.log(data);
    }

    
      catch (error) {
     console.log(error.message);
        }
    
}
*/

async function getStudents(){
    try{
        const data=await apiRequest("/students");
        const formattedStudent=data.map(student=>({
            id:student.student_id ,
            name:student.student_name ,
            age:student.age 

        }));

            setStudents(formattedStudent);
            console.log(formattedStudent);
        } catch (error) {
            console.log(error.message);
        }
    }

    useEffect(() => {
        getStudents();
    }, []);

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
            age: parsedAge
        };

        setStudents(previousStudents => [
            ...previousStudents,
            newStudent
        ]);

        setName("");
        setAge("");
    }

    function deleteStudents(id) {
        setStudents(previousStudents =>
            previousStudents.filter(student => student.id !== id)
        );
    }

    return (
        <div>
            <h1><i>Student Managment Systerm</i></h1>

            <button type="button" onClick={getStudents}>Get Students</button>
            <form onSubmit={addStudent}>
                <input
                    placeholder="Student Name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                />

                <input
                    type="number"
                    placeholder="Age"
                    value={age}
                    onChange={e => setAge(e.target.value)}
                    min={16}
                    max={35}
                    required
                />

                <button type="submit">Add Student</button>

                <h2>Student List</h2>
            </form>

            <table border="1">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Age</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    {students.length === 0 ? (
                        <tr>
                            <td colSpan="3">NO STUDENT FOUND</td>
                        </tr>
                    ) : (
                        students.map(student => (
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
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}

export default Students;


