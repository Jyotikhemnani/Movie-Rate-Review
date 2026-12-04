
const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 4000,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'test',
    ssl: {
        ca: fs.readFileSync(path.join(__dirname, 'ca.pem'))
    }
});

connection.connect((err) => {
    if (err) {
        console.error('TiDB connection failed:', err.message);
        return;
    }
    console.log('TiDB Cloud Connected Successfully!');
});

module.exports = connection;
