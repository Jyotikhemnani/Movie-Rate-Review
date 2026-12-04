
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const db = require('./db');

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();

app.use(cors());
app.use(express.json());

// HOME ROUTE
app.get('/', (req, res) => {
    res.send('Movie Review Website Backend is Running!');
});


// ==========================================
// 1. USER SIGNUP
// ==========================================

app.post('/api/signup', async (req, res) => {

    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                error: 'Please fill all fields.'
            });
        }

        const cleanUsername = username.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (
            !cleanUsername ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            return res.status(400).json({
                error: 'Please enter valid details.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: 'Password must be at least 8 characters.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO users (username, email, password)
            VALUES (?, ?, ?)
        `;

        db.query(
            sql,
            [cleanUsername, cleanEmail, hashedPassword],
            (err, result) => {

                if (err) {
                    if (err.code === 'ER_DUP_ENTRY') {
                        return res.status(409).json({
                            error: 'Email already registered.'
                        });
                    }

                    return res.status(500).json({
                        error: 'Unable to create account.'
                    });
                }

                res.status(201).json({
                    success: true,
                    message: 'Account created successfully!'
                });
            }
        );

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Something went wrong.'
        });
    }
});


// ==========================================
// 2. USER LOGIN
// ==========================================

app.post('/api/login', (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            error: 'Please enter email and password.'
        });
    }

    const cleanEmail = email.trim().toLowerCase();

    const sql = 'SELECT * FROM users WHERE email = ?';

    db.query(sql, [cleanEmail], async (err, results) => {

        if (err) {
            return res.status(500).json({
                error: 'Database error.'
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                error: 'Invalid email or password.'
            });
        }

        const user = results[0];

        try {
            const isMatch = await bcrypt.compare(
                password,
                user.password
            );

            if (!isMatch) {
                return res.status(401).json({
                    error: 'Invalid email or password.'
                });
            }

            const token = jwt.sign(
                {
                    id: user.id,
                    email: user.email
                },
                process.env.JWT_SECRET,
                { expiresIn: '1d' }
            );

            res.json({
                success: true,
                message: 'Login successful!',
                token: token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email
                }
            });

        } catch (error) {
            console.error(error);

            res.status(500).json({
                error: 'Login failed.'
            });
        }
    });
});


// ==========================================
// 3. VERIFY LOGIN TOKEN
// ==========================================

function verifyToken(req, res, next) {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Please login to continue.'
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            error: 'Invalid or expired login session.'
        });
    }
}


// ==========================================
// 4. GET ALL MOVIES
// ==========================================

app.get('/api/movies', (req, res) => {

    const sql = `
        SELECT
            m.*,
            COALESCE(AVG(r.rating), 0) AS average_rating,
            COUNT(r.id) AS total_reviews
        FROM movies m
        LEFT JOIN reviews r ON m.id = r.movie_id
        GROUP BY m.id
    `;

    db.query(sql, (err, results) => {

        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results);
    });
});


// ==========================================
// 5. SUBMIT REVIEW USING LOGGED-IN ACCOUNT
// ==========================================

app.post('/api/reviews', verifyToken, (req, res) => {

    const { movie_id, rating, review_text } = req.body;

    if (!movie_id || !rating || !review_text) {
        return res.status(400).json({
            error: 'Please fill all review fields.'
        });
    }

    const movieId = Number(movie_id);
    const movieRating = Number(rating);
    const comment = review_text.trim();

    if (
        !Number.isInteger(movieId) ||
        movieId <= 0 ||
        !Number.isInteger(movieRating) ||
        movieRating < 1 ||
        movieRating > 5 ||
        !comment
    ) {
        return res.status(400).json({
            error: 'Invalid review details.'
        });
    }

    const sql = `
        INSERT INTO reviews
        (movie_id, user_id, username, rating, comment, review_date)
        SELECT ?, id, username, ?, ?, NOW()
        FROM users
        WHERE id = ?
    `;

    db.query(
        sql,
        [movieId, movieRating, comment, req.user.id],
        (err, result) => {

            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: 'User account not found.'
                });
            }

            res.status(201).json({
                success: true,
                message: 'Review submitted successfully!',
                reviewId: result.insertId
            });
        }
    );
});


// ==========================================
// 6. GET REVIEWS OF A SELECTED MOVIE
// ==========================================

app.get('/api/reviews/:movieId', (req, res) => {

    const movieId = Number(req.params.movieId);

    if (!Number.isInteger(movieId) || movieId <= 0) {
        return res.status(400).json({
            error: 'Invalid movie ID.'
        });
    }

    const sql = `
        SELECT
            id,
            user_id,
            username AS reviewer_name,
            rating,
            comment AS review_text,
            review_date AS created_at
        FROM reviews
        WHERE movie_id = ?
        ORDER BY review_date DESC
    `;

    db.query(sql, [movieId], (err, results) => {

        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results);
    });
});


// ==========================================
// 7. START SERVER
// ==========================================

const PORT = process.env.PORT || 3001;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
        console.log('Movie and Review APIs are ready!');
    });
}

module.exports = app;