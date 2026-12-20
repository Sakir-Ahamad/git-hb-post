const validatestudent =(req,res,next)=> {

    if(
        !req.body ||
        typeof req.body!=="object" ||
        Array.isArray (req.body)
    )

    {
        return res.status(400).json({
            message:"invalid request body"
        });
    }

   const {student_name,age,email,course_id}=req.body; 
   
   
   //valid studentt name

   if (
    typeof student_name!=="string" ||
    student_name.trim()==" " ||
    student_name.trim().length>100

   ) 
   
{

return res.status (400).json({
    message:"invalid student name"
});

}    

// validate age

if (
    !Number.isInteger(age) ||
    age<16 ||
    age>30

)

{
    return res.status(400).json({
        message:"age must be an integer between 16 and 30"
    });
}

//  validate email 

 if (
    typeof email!=="string" ||
    email.trim().length>150
 )

 {
    return res.status(400).json({
        message:"invalid email"
    });
 }

 // validate course_id

 if (
    !Number.isInteger(course_id)||
    course_id<1
 )

 {
    return res.status (400).json({
        message:"invalid course_id"
    });
 }

 // normalization validate data
 req.body ={
    student_name:student_name.trim(),
    age,
    email:email.trim (),
    course_id
 };

 next();
};

export default validatestudent;