// Run as a database administrator, never as the application account.
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const grants = {users:'SELECT, INSERT, UPDATE',roles:'SELECT',user_roles:'SELECT, INSERT, DELETE',students:'SELECT, INSERT, UPDATE',courses:'SELECT',enrollments:'SELECT, INSERT, DELETE',grades:'SELECT, INSERT, UPDATE',audit_logs:'SELECT, INSERT',sessions:'SELECT, INSERT, UPDATE, DELETE'};
(async()=>{
 const test=process.argv.includes('--test');
 const name=test?'university_records_test':'university_records';
 const user=test?'urs_test_app':'urs_app';
 const password=process.env.DB_PASSWORD;
 if (!password || password.length<16) throw Error('Set DB_PASSWORD to a unique password of at least 16 characters');
 if (!process.env.DB_ADMIN_PASSWORD) throw Error('Set DB_ADMIN_PASSWORD temporarily');
 const cx=await mysql.createConnection({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),user:process.env.DB_ADMIN_USER||'root',password:process.env.DB_ADMIN_PASSWORD,multipleStatements:true});
 try {
  if(test && process.argv.includes('--reset')) await cx.query('DROP DATABASE IF EXISTS university_records_test');
  const [existing]=await cx.execute('SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[name]);
  if(existing.length) throw Error('Database already exists; back up and use a fresh database. Only --test --reset permits automatic reset.');
  const read=f=>fs.readFileSync(path.join(__dirname,'../database',f),'utf8').replace(/\buniversity_records\b/g,name).replace(/^DELIMITER .*$/gm,'').replace(/END\/\//g,'END;');
  // Trigger bodies contain internal semicolons; mysql server parses compound statements.
  await cx.query(read('schema.sql'));
  if(test || process.argv.includes('--demo')) await cx.query(read('seed-data.sql'));
  // Refuse existing accounts rather than silently retaining broad grants.
  const [accounts]=await cx.execute('SELECT User FROM mysql.user WHERE User=? AND Host=?',[user,'localhost']);
  if(accounts.length && test && process.argv.includes('--reset')) await cx.query('DROP USER ?@?',[user,'localhost']);
  await cx.query('CREATE USER ?@? IDENTIFIED BY ?', [user,'localhost',password]);
  for(const [table,rights] of Object.entries(grants)) await cx.query(`GRANT ${rights} ON \`${name}\`.\`${table}\` TO ?@?`,[user,'localhost']);
  console.log(`Provisioned ${name}; application account ${user}@localhost`);
 } finally {await cx.end();}
})().catch(e=>{console.error('Provisioning failed:',e.code||e.message);process.exitCode=1;});
