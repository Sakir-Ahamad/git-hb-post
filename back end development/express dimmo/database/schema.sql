--course table

CREATE TABLE IF NOT EXISTS project_course (
    course_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_name VARCHAR (100) NOT NULL UNIQUE,
    duration INTEGER NOT NULL CHECK (duration > 0),


);

--student table

CREATE TABLE IF NOT EXISTS project_student (
    student_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_name VARCHAR (100) NOT NULL,
    age INTEGER NOT NULL CHECK (age BETWEEN 18 AND 30),
    email VARCHAR (100) NOT NULL UNIQUE,
    course_id INTEGER NOT NULL,
    status VARCHARE (20) NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT fk_project_course FOREIGN KEY (course_id) REFERENCES project_course (course_id)

);
