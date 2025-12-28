const express=require('express');const bodyParser=require('body-parser');const mysql=require('mysql2/promise');const {v4:uuidv4}=require('uuid');
const app=express();app.use(bodyParser.json());
const {DB_HOST='db',DB_USER='app',DB_PASSWORD='password',DB_NAME='careforall'}=process.env;
let pool;(async()=>{pool=mysql.createPool({host:DB_HOST,user:DB_USER,password:DB_PASSWORD,database:DB_NAME,waitForConnections:true,connectionLimit:10});})();
app.post('/api/campaigns',async(req,res)=>{const{id}=req.body;const title=req.body.title||'Untitled';const idd=uuidv4();await pool.query('INSERT INTO campaigns (id,title,description,goal) VALUES (?,?,?,?)',[idd,title,req.body.description||null,req.body.goal||0]);res.status(201).json({id:idd,title});});
app.get('/api/campaigns',async(req,res)=>{const [rows]=await pool.query('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 100');res.json(rows);});
app.listen(4004,()=>console.log('campaign listening 4004'));
