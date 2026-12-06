import dotenv from 'dotenv';
dotenv.config();

console.log("host: ",process.env.DB_HOST);
console.log("port: ",process.env.DB_PORT);
console.log("database: ",process.env.DB_NAME);
console.log("user: ",process.env.DB_USER);
//console.log("password: ",process.env.DB_PASSWORD);
