--insert course

INSERT INTO project_course (course_name, duration)
VALUES
('computer science', 25),
('information technology', 20),
('civil engineering', 30),
('mechanical engineering', 27),
('electrical engineering', 22),

ON CONFLICT (course_name) DO NOTHING;


--insert student 
INSERT INTO project_student (student_name, age, email, course_id)
VALUES 
('John ', 22, 'john@gmail.com', (SELECT course_id FROM project_course WHERE course_name = 'computer science')),
('Nimal', 23, 'nimal@gmail.com', (SELECT course_id FROM project_course WHERE course_name = 'information technology')),

ON CONFLICT (email) DO NOTHING;
