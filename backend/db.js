
const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 4000,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'test',
    ssl: {
        ca: fs.readFileSync(path.join(__dirname, 'ca.pem'))
    },
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0
});

pool.getConnection((err, connection) => {
    if (err) {
        console.error('TiDB connection failed:', err.message);
        return;
    }

    console.log('TiDB Cloud Connected Successfully!');
    connection.release();
});

module.exports = pool;
