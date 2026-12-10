const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 5000;
const TMDB_BASE = "https://api.themoviedb.org/3";

app.use(cors());
app.use(express.json());

// Rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false
});

// Home route
app.get("/", (req, res) => {
    res.send("MovieFinder Backend is running!");
});

// TMDB API route
app.get("/api/tmdb", apiLimiter, async (req, res) => {

    console.log("TMDB request received:", req.query.endpoint);

    try {
        const endpoint = req.query.endpoint;

        // Check endpoint
        if (!endpoint || typeof endpoint !== "string") {
            return res.status(400).json({
                error: "TMDB endpoint is required"
            });
        }

        const url = new URL(endpoint, "https://tmdb.local");

        // Allow only required TMDB endpoints
        const allowedEndpoint =
            url.origin === "https://tmdb.local" &&
            (
                url.pathname.startsWith("/movie/") ||
                url.pathname === "/search/movie" ||
                url.pathname === "/genre/movie/list"
            );

        if (!allowedEndpoint) {
            return res.status(400).json({
                error: "This TMDB endpoint is not allowed"
            });
        }

        // Check API token
        if (!process.env.TMDB_ACCESS_TOKEN) {
            return res.status(500).json({
                error: "TMDB token is missing in .env"
            });
        }

        // Send request to TMDB
        const response = await fetch(
            TMDB_BASE + url.pathname + url.search,
            {
                method: "GET",
                headers: {
                    Authorization:
                        `Bearer ${process.env.TMDB_ACCESS_TOKEN}`,
                    accept: "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("TMDB API response:", data);

            return res.status(response.status).json(data);
        }

        res.json(data);

    } catch (error) {

        console.error("TMDB request error:", error);
        console.error("Actual cause:", error.cause);

        res.status(500).json({
            error: error.message,
            cause: error.cause?.message || "Unknown cause"
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(
        `MovieFinder backend running at http://localhost:${PORT}`
    );
});
