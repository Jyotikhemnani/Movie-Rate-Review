
const API_URL = "https://movie-rate-review-backend-new.vercel.app/api";

let movies = [];
let selectedMovieId = null;
let authMode = "login";

// SECURITY HELPER
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// AUTH MODAL
function createAuthModal() {
    if (document.getElementById("authModal")) return;

    document.body.insertAdjacentHTML("beforeend", `
        <div id="authModal" class="auth-modal">
            <div class="auth-box">
                <button id="closeAuth" class="close-auth">&times;</button>
                <h2 id="authTitle">Login</h2>

                <form id="authForm">
                    <input type="text" id="authUsername"
                        placeholder="Username" style="display:none;">

                    <input type="email" id="authEmail"
                        placeholder="Email" required>

                    <input type="password" id="authPassword"
                        placeholder="Password" required>

                    <button type="submit" id="authSubmit">Login</button>
                </form>

                <p id="authMessage"></p>
            </div>
        </div>
    `);
}

// AUTHENTICATION ELEMENTS
createAuthModal();

const authModal = document.getElementById("authModal");
const loginBtn = document.getElementById("loginBtn");
const signupBtn = document.getElementById("signupBtn");
const closeAuth = document.getElementById("closeAuth");

const authForm = document.getElementById("authForm");
const authTitle = document.getElementById("authTitle");
const authUsername = document.getElementById("authUsername");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authSubmit = document.getElementById("authSubmit");
const authMessage = document.getElementById("authMessage");

// OPEN AUTH MODAL
function openAuth(mode) {
    authMode = mode;

    authTitle.textContent =
        mode === "signup" ? "Create Account" : "Login";

    authSubmit.textContent =
        mode === "signup" ? "Sign Up" : "Login";

    authUsername.style.display =
        mode === "signup" ? "block" : "none";

    authUsername.required = mode === "signup";
    authMessage.textContent = "";

    authModal.style.display = "flex";
}

// LOGIN BUTTON
if (loginBtn) {
    loginBtn.addEventListener("click", () => {
        if (localStorage.getItem("user")) return;
        openAuth("login");
    });
}

// SIGNUP / LOGOUT BUTTON
if (signupBtn) {
    signupBtn.addEventListener("click", () => {
        if (localStorage.getItem("user")) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            updateAuthButtons();
        } else {
            openAuth("signup");
        }
    });
}

// CLOSE MODAL
if (closeAuth) {
    closeAuth.addEventListener("click", () => {
        authModal.style.display = "none";
    });
}

// LOGIN AND SIGNUP
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = authUsername.value.trim();
    const email = authEmail.value.trim();
    const password = authPassword.value;

    const endpoint =
        authMode === "signup" ? "/signup" : "/login";

    const requestData = authMode === "signup"
        ? { username, email, password }
        : { email, password };

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();

        if (!response.ok) {
            authMessage.textContent =
                data.error || "Something went wrong.";
            return;
        }

        authMessage.textContent =
            data.message || "Success!";

        if (authMode === "login") {
            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            updateAuthButtons();

            setTimeout(() => {
                authModal.style.display = "none";
                authForm.reset();
            }, 1000);
        } else {
            authForm.reset();
        }

    } catch (error) {
        authMessage.textContent = "Server connection failed.";
        console.error(error);
    }
});

// UPDATE NAVBAR
function updateAuthButtons() {
    const user = JSON.parse(localStorage.getItem("user"));

    if (loginBtn) {
        loginBtn.textContent = user ? user.username : "Login";
    }

    if (signupBtn) {
        signupBtn.textContent = user ? "Logout" : "Sign Up";
    }
}

// LOAD MOVIES
async function loadMovies() {
    const container = document.getElementById("movieContainer");

    try {
        const response = await fetch(`${API_URL}/movies`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load movies");
        }

        movies = data;

        displayMovies(movies);
        populateMovieSelect();

    } catch (error) {
        if (container) {
            container.textContent = "Unable to load movies.";
        }

        console.error(error);
    }
}

// DISPLAY MOVIES
function displayMovies(movieList) {
    const container = document.getElementById("movieContainer");

    if (!container) return;

    container.innerHTML = "";

    if (movieList.length === 0) {
        container.textContent = "No movies found.";
        return;
    }

    movieList.forEach(movie => {
        const card = document.createElement("div");
        card.className = "movie-card";

        card.innerHTML = `
            <img
                src="${escapeHTML(movie.poster)}"
                alt="${escapeHTML(movie.title)}"
                onerror="this.src='https://placehold.co/300x450/222/fff?text=No+Poster'"
            >

            <div class="movie-info">
                <h3>${escapeHTML(movie.title)}</h3>

                <p>
                    ${escapeHTML(movie.genre)}
                    | ${escapeHTML(movie.release_year)}
                </p>

                <p>${escapeHTML(movie.description)}</p>

                <div class="rating">
                    ★ ${Number(movie.average_rating).toFixed(1)}/5
                    (${Number(movie.total_reviews)} reviews)
                </div>

                <button class="review-btn"
                    data-movie-id="${Number(movie.id)}">
                    Rate & Review
                </button>
            </div>
        `;

        container.appendChild(card);
    });

    container.querySelectorAll(".review-btn").forEach(button => {
        button.addEventListener("click", function () {
            const movieId = Number(this.dataset.movieId);

            if (document.getElementById("reviewForm")) {
                selectMovie(movieId);
            } else {
                window.location.href =
                    `reviews.html?movieId=${movieId}`;
            }
        });
    });
}

// POPULATE MOVIE DROPDOWN
function populateMovieSelect() {
    const select = document.getElementById("selectedMovie");

    if (!select || select.tagName !== "SELECT") return;

    select.innerHTML = `
        <option value="">Select a Movie</option>
    `;

    movies.forEach(movie => {
        const option = document.createElement("option");

        option.value = movie.id;
        option.textContent = movie.title;

        select.appendChild(option);
    });

    const params = new URLSearchParams(window.location.search);
    const movieId = Number(params.get("movieId"));

    if (movieId && movies.some(m => Number(m.id) === movieId)) {
        select.value = movieId;
        selectedMovieId = movieId;
        loadReviews(movieId);
    }
}

// SEARCH MOVIES
const searchInput = document.getElementById("searchInput");

if (searchInput) {
    searchInput.addEventListener("input", function () {
        const searchValue = this.value.toLowerCase().trim();

        const filteredMovies = movies.filter(movie =>
            movie.title.toLowerCase().includes(searchValue)
        );

        displayMovies(filteredMovies);
    });
}

// SELECT MOVIE
function selectMovie(movieId) {
    selectedMovieId = movieId;

    const movie = movies.find(m => Number(m.id) === movieId);

    if (!movie) return;

    const selectedMovie = document.getElementById("selectedMovie");

    if (selectedMovie) {
        if (selectedMovie.tagName === "SELECT") {
            selectedMovie.value = movieId;
        } else {
            selectedMovie.textContent =
                `You are reviewing: ${movie.title}`;
        }
    }

    const reviewsSection = document.getElementById("reviews");

    if (reviewsSection) {
        reviewsSection.scrollIntoView({ behavior: "smooth" });
    }

    loadReviews(movieId);
}

// DROPDOWN CHANGE
const movieSelect = document.getElementById("selectedMovie");

if (movieSelect && movieSelect.tagName === "SELECT") {
    movieSelect.addEventListener("change", function () {
        selectedMovieId = Number(this.value) || null;

        if (selectedMovieId) {
            loadReviews(selectedMovieId);
        } else {
            const container =
                document.getElementById("reviewContainer");

            if (container) container.innerHTML = "";
        }
    });
}

// LOAD REVIEWS
async function loadReviews(movieId) {
    const container = document.getElementById("reviewContainer");

    if (!container) return;

    container.textContent = "Loading reviews...";

    try {
        const response = await fetch(
            `${API_URL}/reviews/${movieId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load reviews");
        }

        container.innerHTML = "";

        if (data.length === 0) {
            container.textContent =
                "No reviews yet. Be the first to review!";
            return;
        }

        data.forEach(review => {
            const item = document.createElement("div");
            item.className = "review-item";

            item.innerHTML = `
                <h4>${escapeHTML(review.reviewer_name)}</h4>

                <div class="rating">
                    ★ ${Number(review.rating)}/5
                </div>

                <p>${escapeHTML(review.review_text)}</p>

                <small>
                    ${escapeHTML(review.created_at || review.review_date || "")}
                </small>
            `;

            container.appendChild(item);
        });

    } catch (error) {
        container.textContent = "Unable to load reviews.";
        console.error(error);
    }
}

// SUBMIT REVIEW
const reviewForm = document.getElementById("reviewForm");

if (reviewForm) {
    reviewForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const message = document.getElementById("formMessage");
        const submitBtn = document.getElementById("submitBtn");
        const token = localStorage.getItem("token");

        if (!token) {
            message.textContent =
                "Please login before submitting a review.";

            openAuth("login");
            return;
        }

        if (!selectedMovieId) {
            message.textContent = "Please select a movie first.";
            return;
        }

        const reviewData = {
            movie_id: selectedMovieId,
            rating: Number(document.getElementById("rating").value),
            review_text: document.getElementById("reviewText").value.trim()
        };

        submitBtn.disabled = true;
        message.textContent = "Submitting your review...";

        try {
            const response = await fetch(`${API_URL}/reviews`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(reviewData)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "Review submission failed"
                );
            }

            message.textContent =
                "Review submitted successfully!";

            this.reset();

            const select = document.getElementById("selectedMovie");

            if (select && select.tagName === "SELECT") {
                select.value = "";
            }

            await loadMovies();
            await loadReviews(selectedMovieId);

        } catch (error) {
            message.textContent = error.message;
            console.error(error);

        } finally {
            submitBtn.disabled = false;
        }
    });
}

// INITIALIZE WEBSITE
updateAuthButtons();
loadMovies();
