const API_BASE = "https://moviefinder-1mez.onrender.com";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

// Get HTML elements

const searchInput = document.getElementById("movieInput");
const searchButton = document.getElementById("searchButton");
const movieContainer = document.getElementById("movieContainer");
const statusMessage = document.getElementById("statusMessage");
const sectionTitle = document.getElementById("sectionTitle");
const genreFilter = document.getElementById("genreFilter");
const sortMovies = document.getElementById("sortMovies");
const loadMoreButton = document.getElementById("loadMoreButton");

let currentPage = 1;
let totalPages = 1;
let currentBrowse = { type: "popular" };
let isLoadingMore = false;

let currentHeading = "Popular Movies";
let currentShowRecommendationButton = true;

const watchlistContainer = document.getElementById("watchlistContainer");
const watchlistStatus = document.getElementById("watchlistStatus");

let lastQuery = "";
let lastSearchMovies = [];

let watchlist = [];

try {
    watchlist = JSON.parse(
        localStorage.getItem("movieFinderWatchlist") || "[]"
    );

    if (!Array.isArray(watchlist)) {
        watchlist = [];
    }
} catch (error) {
    console.error("Could not read watchlist:", error);
    watchlist = [];
}

// Only attach search events when the search page is open
if (searchButton && searchInput) {
    searchButton.addEventListener("click", searchMovie);

    searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            searchMovie();
        }
    });
}

if (loadMoreButton) {
    loadMoreButton.addEventListener("click", loadMoreMovies);
}

// Load TMDB genres and filter the currently displayed movie list.
if (genreFilter) {
    genreFilter.addEventListener("change", function () {
        displayMovies(
            lastSearchMovies,
            currentHeading,
            currentShowRecommendationButton,
            true
        );
    });
}

// Re-render the current movies whenever the sorting option changes.
if (sortMovies) {
    sortMovies.addEventListener("change", function () {
        displayMovies(
            lastSearchMovies,
            currentHeading,
            currentShowRecommendationButton,
            true
        );
    });
}

// Load the correct content for the current page
if (watchlistContainer && watchlistStatus) {
    renderWatchlist();
} else if (movieContainer) {
    loadGenres();
    loadPopularMovies();
}


// Function to communicate with TMDB API

async function apiRequest(endpoint) {
    const response = await fetch(
        `${API_BASE}/api/tmdb?endpoint=${encodeURIComponent(endpoint)}`
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.status_message ||
            data.error ||
            `API request failed: ${response.status}`
        );
    }

    return data;
}

// Get genre names from TMDB for the filter dropdown.
async function loadGenres() {
    if (!genreFilter) return;

    try {
        const data = await apiRequest("/genre/movie/list?language=en-US");
        const genres = data.genres || [];

        genres.forEach(function (genre) {
            const option = document.createElement("option");
            option.value = genre.id;
            option.textContent = genre.name;
            genreFilter.appendChild(option);
        });
    } catch (error) {
        console.error("Could not load movie genres:", error);
    }
}

// Load popular movies when the website opens
async function loadPopularMovies() {
    sectionTitle.textContent = "Popular Movies";
    statusMessage.textContent = "Loading popular movies...";

    try {
        currentBrowse = { type: "popular" };
        currentPage = 1;
        const data = await apiRequest(
            "/movie/popular?language=en-US&page=1"
        );

        lastSearchMovies = data.results || [];
        totalPages = data.total_pages || 1;
        displayMovies(lastSearchMovies, "Popular Movies", true);
    } catch (error) {
        console.error("Popular movies error:", error);
        statusMessage.textContent = error.message;
    }
}

// Search movies by title
async function searchMovie() {
    const query = searchInput.value.trim();

    if (query === "") {
        statusMessage.textContent = "Please enter a movie name.";
        searchInput.focus();
        return;
    }

    lastQuery = query;
    movieContainer.replaceChildren();
    removeBackButton();

    sectionTitle.textContent = "Search Results";
    statusMessage.textContent = "Searching movies...";

    try {
        currentBrowse = { type: "search", query };
        currentPage = 1;
        const data = await apiRequest(
            `/search/movie?query=${encodeURIComponent(query)}&language=en-US&page=1`
        );

        lastSearchMovies = data.results || [];
        totalPages = data.total_pages || 1;

        displayMovies(lastSearchMovies, "Search Results", true);

    } catch (error) {
        console.error("Search error:", error);
        statusMessage.textContent =
            `Unable to search movies: ${error.message}`;
    }
}

// Display movie cards
function displayMovies(movies, heading, showRecommendationButton, preserveBackButton = false) {
    movieContainer.replaceChildren();
    if (!preserveBackButton) {
        removeBackButton();
    }

    currentHeading = heading;
    currentShowRecommendationButton = showRecommendationButton;
    sectionTitle.textContent = heading;
    // Keep the Watchlist section up to date
renderWatchlist();

    if (!movies || movies.length === 0) {
        statusMessage.textContent =
            "No movies found. Try another movie name.";
        updateLoadMoreButton();
        return;
    }

    // Apply the selected genre to the current popular/search/recommendation results.
    const selectedGenre = genreFilter ? genreFilter.value : "";
    const filteredMovies = selectedGenre
        ? movies.filter(movie =>
            Array.isArray(movie.genre_ids) &&
            movie.genre_ids.includes(Number(selectedGenre))
        )
        : movies;

    // Sort a copy of the filtered movies so the original API results stay intact.
    const moviesToShow = [...filteredMovies];
    const selectedSort = sortMovies ? sortMovies.value : "default";

    if (selectedSort === "popularity") {
        moviesToShow.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    } else if (selectedSort === "rating") {
        moviesToShow.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    } else if (selectedSort === "release-newest") {
        moviesToShow.sort((a, b) =>
            (b.release_date || "").localeCompare(a.release_date || "")
        );
    } else if (selectedSort === "release-oldest") {
        moviesToShow.sort((a, b) =>
            (a.release_date || "").localeCompare(b.release_date || "")
        );
    } else if (selectedSort === "title") {
        moviesToShow.sort((a, b) =>
            (a.title || "").localeCompare(b.title || "")
        );
    }

    if (moviesToShow.length === 0) {
        statusMessage.textContent = selectedGenre
            ? "No movies found in this genre. Try another genre."
            : "No movies found. Try another movie name.";
        updateLoadMoreButton();
        return;
    }

    statusMessage.textContent = selectedGenre
        ? `Showing ${moviesToShow.length} movies in the selected genre.`
        : `Showing ${moviesToShow.length} movies.`;
    updateLoadMoreButton();

    moviesToShow.forEach(function (movie) {
        const card = createMovieCard(
            movie,
            showRecommendationButton
        );

        movieContainer.appendChild(card);
    });
}

// Show or hide the Load More button based on TMDB pagination.
function updateLoadMoreButton() {
    if (!loadMoreButton) return;

    const hasMorePages = currentPage < totalPages;
    loadMoreButton.hidden = !hasMorePages;
    loadMoreButton.disabled = isLoadingMore;

    if (isLoadingMore) {
        loadMoreButton.textContent = "Loading...";
    } else {
        loadMoreButton.textContent = "Load More Movies";
    }
}

// Fetch the next page for the currently active movie list.
async function loadMoreMovies() {
    if (isLoadingMore || currentPage >= totalPages) return;

    isLoadingMore = true;
    updateLoadMoreButton();

    const nextPage = currentPage + 1;
    let endpoint = "";

    if (currentBrowse.type === "popular") {
        endpoint = `/movie/popular?language=en-US&page=${nextPage}`;
    } else if (currentBrowse.type === "search") {
        endpoint = `/search/movie?query=${encodeURIComponent(currentBrowse.query)}&language=en-US&page=${nextPage}`;
    } else if (currentBrowse.type === "recommendations") {
        endpoint = `/movie/${currentBrowse.movieId}/recommendations?language=en-US&page=${nextPage}`;
    } else {
        isLoadingMore = false;
        updateLoadMoreButton();
        return;
    }

    try {
        const data = await apiRequest(endpoint);
        const newMovies = data.results || [];
        currentPage = nextPage;
        totalPages = data.total_pages || currentPage;

        // Avoid duplicate cards if the API returns overlapping results.
        const existingIds = new Set(lastSearchMovies.map(movie => movie.id));
        newMovies.forEach(movie => {
            if (!existingIds.has(movie.id)) {
                lastSearchMovies.push(movie);
            }
        });

        displayMovies(
            lastSearchMovies,
            currentHeading,
            currentShowRecommendationButton,
            true
        );
    } catch (error) {
        console.error("Could not load more movies:", error);
        statusMessage.textContent = `Unable to load more movies: ${error.message}`;
    } finally {
        isLoadingMore = false;
        updateLoadMoreButton();
    }
}

// Create one movie card


function createMovieCard(movie, showRecommendationButton, isWatchlist = false) {
    const card = document.createElement("article");
    card.className = "movie-card";

    // Poster
    const posterBox = document.createElement("div");
    posterBox.className = "poster";

    if (movie.poster_path) {
        const image = document.createElement("img");
        image.src = IMAGE_BASE + movie.poster_path;
        image.alt = `${movie.title || "Movie"} poster`;
        image.loading = "lazy";

        image.onerror = function () {
            image.remove();
            posterBox.textContent = "🎬 No Poster";
        };

        posterBox.appendChild(image);
    } else {
        posterBox.textContent = "🎬 No Poster";
    }

    // Movie information
    const info = document.createElement("div");
    info.className = "movie-info";

    const title = document.createElement("h3");
    title.textContent = movie.title || "Untitled";

    const rating = document.createElement("p");
    rating.className = "rating";
    rating.textContent =
        `⭐ ${Number(movie.vote_average || 0).toFixed(1)} | ` +
        `${movie.release_date ? movie.release_date.slice(0, 4) : "Year unknown"}`;

    const overview = document.createElement("p");
    overview.className = "overview";

    const description = movie.overview || "No description available.";
    overview.textContent = description.length > 130
        ? description.slice(0, 130) + "..."
        : description;

    // Buttons
    const actions = document.createElement("div");
    actions.className = "movie-actions";

    // View Details button
    const detailsButton = document.createElement("button");
    detailsButton.textContent = "View Details";

    detailsButton.addEventListener("click", function () {
        showMovieDetails(movie.id);
    });

    actions.appendChild(detailsButton);

    // Watch Trailer button
    const trailerButton = document.createElement("button");
    trailerButton.className = "trailer-btn";
    trailerButton.textContent = "▶ Watch Trailer";

    trailerButton.addEventListener("click", function () {
        showMovieTrailer(movie.id);
    });

    actions.appendChild(trailerButton);

    // Watchlist button
    const saved = watchlist.some(item => item.id === movie.id);

    const watchlistButton = document.createElement("button");
    watchlistButton.className = saved
        ? "watchlist-button saved"
        : "watchlist-button";

    watchlistButton.textContent = isWatchlist
        ? "✕ Remove"
        : saved
            ? "❤️ Saved"
            : "♡ Watchlist";

    watchlistButton.addEventListener("click", function () {
        if (isWatchlist) {
            removeFromWatchlist(movie.id);
        } else {
            toggleWatchlist(movie);
        }
    });

    actions.appendChild(watchlistButton);

    // Recommendation button
    if (showRecommendationButton) {
        const recommendButton = document.createElement("button");
        recommendButton.className = "secondary";
        recommendButton.textContent = "Get Recommendations";

        recommendButton.addEventListener("click", function () {
            getRecommendations(movie.id);
        });

        actions.appendChild(recommendButton);
    }

    info.append(title, rating, overview, actions);
    card.append(posterBox, info);

    return card;
}



// Get recommendations for a selected movie
async function getRecommendations(movieId) {
    movieContainer.replaceChildren();
    removeBackButton();

    sectionTitle.textContent = "Recommended Movies";
    statusMessage.textContent = "Loading recommendations...";

    try {
        
const data = await apiRequest(
    `/movie/${movieId}/recommendations?language=en-US&page=1`
);

lastSearchMovies = data.results || [];

displayMovies(
    lastSearchMovies,
    "Recommended Movies",
    false
);


        // Add a button to return to the previous results
        const backButton = document.createElement("button");

        backButton.id = "backButton";
        backButton.className = "back-button";
        backButton.textContent = "← Back to Movies";

        backButton.addEventListener("click", function () {
            if (lastQuery) {
                searchInput.value = lastQuery;
                searchMovie();
            } else {
                displayMovies(
                    lastSearchMovies,
                    "Popular Movies",
                    true
                );
            }
        });

        movieContainer.before(backButton);

    } catch (error) {
        console.error("Recommendation error:", error);
        statusMessage.textContent =
            `Unable to load recommendations: ${error.message}`;
    }
}

// Remove the previous Back button if one exists
function removeBackButton() {
    const oldButton = document.getElementById("backButton");

    if (oldButton) {
        oldButton.remove();
    }
}

// Show complete movie details


const movieModal = document.getElementById("movieModal");
const modalBody = document.getElementById("modalBody");
const closeModalButton = document.getElementById("closeModal");
const modalBackdrop = document.getElementById("modalBackdrop");

// Open Movie Modal
function openMovieModal() {
    if (!movieModal) return;

    movieModal.classList.add("active");
    movieModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

// Close Movie Modal and stop video playback
function closeMovieModal() {
    movieModal.classList.remove("active");
    movieModal.setAttribute("aria-hidden", "true");

    // Remove iframe to stop trailer audio and video
    modalBody.innerHTML = "";
}

if (closeModalButton) {
    closeModalButton.addEventListener("click", closeMovieModal);
}

if (modalBackdrop) {
    modalBackdrop.addEventListener("click", closeMovieModal);
}

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && movieModal?.classList.contains("active")) {
        closeMovieModal();
    }
});


// Close using the X button or backdrop
closeModalButton.addEventListener("click", closeMovieModal);
modalBackdrop.addEventListener("click", closeMovieModal);

// Close using the Escape key
document.addEventListener("keydown", function (event) {
    if (
        event.key === "Escape" &&
        movieModal.classList.contains("active")
    ) {
        closeMovieModal();
    }
});

// Escape text before inserting API data into HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];
    });
}

// Show beautiful movie details
async function showMovieDetails(movieId) {
  modalBody.dataset.movieId = String(movieId);
    modalBody.innerHTML = `
        <div class="modal-loading">
            <h2>🎬 Loading movie details...</h2>
            <p>Please wait a moment.</p>
        </div>
    `;


    openMovieModal();

    try {
        const movie = await apiRequest(
            `/movie/${movieId}?language=en-US`
        );

        const title = escapeHTML(movie.title || "Untitled Movie");
        const rating = Number(movie.vote_average || 0).toFixed(1);
        const releaseDate = escapeHTML(
            movie.release_date || "Not available"
        );
        const runtime = movie.runtime
            ? `${movie.runtime} minutes`
            : "Not available";

        const genres = movie.genres?.length
            ? movie.genres.map(genre => escapeHTML(genre.name)).join(" · ")
            : "Not available";

        const overview = escapeHTML(
            movie.overview || "No overview is available for this movie."
        );

        const poster = movie.poster_path
            ? `
                <img
                    class="modal-poster"
                    src="${IMAGE_BASE}${escapeHTML(movie.poster_path)}"
                    alt="${title} poster"
                >
            `
            : `<div class="modal-poster-placeholder">🎬</div>`;

        modalBody.innerHTML = `
            <div class="modal-layout">
                <div>
                    ${poster}
                </div>

                <div class="modal-info">
                    <h2 id="modalTitle">${title}</h2>

                    <p class="modal-rating">
                        ⭐ ${rating}/10
                    </p>

                    <div class="modal-meta">
                        <span>📅 ${releaseDate}</span>
                        <span>⏱️ ${runtime}</span>
                    </div>

                    <h3>Genres</h3>
                    <p class="modal-overview">${genres}</p>

                    <h3>Overview</h3>
                    <p class="modal-overview">${overview}</p>
                </div>
            </div>
        `;
        loadWatchProviders(movieId);

        // Focus the close button after the content loads
        closeModalButton.focus();

    } catch (error) {
        console.error("Movie details error:", error);

        modalBody.innerHTML = `
            <div class="modal-loading">
                <h2>Unable to load details</h2>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

async function showMovieTrailer(movieId) {
    try {
        const data = await apiRequest(
            `/movie/${movieId}/videos?language=en-US`
        );

        const trailer = data.results.find(video =>
            video.site === "YouTube" &&
            video.type === "Trailer" &&
            video.official === true
        ) || data.results.find(video =>
            video.site === "YouTube" &&
            video.type === "Trailer"
        );

        if (!trailer) {
            alert("Sorry, trailer is not available for this movie.");
            return;
        }

        const trailerHTML = `
            <div class="trailer-container">
                <h2>Watch Trailer</h2>

                <iframe
                    src="https://www.youtube.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1"
                    title="Movie Trailer"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowfullscreen>
                </iframe>
            </div>
        `;

        modalBody.innerHTML = trailerHTML;
        openMovieModal();

    } catch (error) {
        console.error("Trailer error:", error);
        alert("Unable to load trailer. Please try again.");
    }
}

function saveWatchlist() {
    localStorage.setItem(
        "movieFinderWatchlist",
        JSON.stringify(watchlist)
    );
    updateWatchlistCount();
}

function toggleWatchlist(movie) {
    const alreadySaved = watchlist.some(item => item.id === movie.id);

    if (alreadySaved) {
        watchlist = watchlist.filter(item => item.id !== movie.id);
    } else {
        watchlist.push(movie);
    }

    saveWatchlist();
    refreshCurrentMovies();
    renderWatchlist();
}


function removeFromWatchlist(movieId) {
    // Remove the selected movie
    watchlist = watchlist.filter(movie => movie.id !== movieId);

    // Save the updated list
    localStorage.setItem(
        "movieFinderWatchlist",
        JSON.stringify(watchlist)
    );

    // Immediately refresh the Watchlist page
    renderWatchlist();
    updateWatchlistCount();
}



function renderWatchlist() {
    if (!watchlistContainer || !watchlistStatus) return;

    watchlistContainer.replaceChildren();

    if (watchlist.length === 0) {
        watchlistStatus.textContent = "0 movies saved.";

        const empty = document.createElement("div");
        empty.className = "watchlist-empty";

        const heading = document.createElement("h3");
        heading.textContent = "🎬 Your watchlist is empty";

        const message = document.createElement("p");
        message.textContent =
            "Go to Movies and click ♡ Watchlist to save your favorites.";

        const link = document.createElement("a");
        link.href = "index.html#movies";
        link.className = "back-home";
        link.textContent = "Explore Movies";

        empty.append(heading, message, link);
        watchlistContainer.appendChild(empty);
        return;
    }

    watchlistStatus.textContent =
        `${watchlist.length} movie${watchlist.length === 1 ? "" : "s"} saved.`;

    watchlist.forEach(function (movie) {
        watchlistContainer.appendChild(
            createMovieCard(movie, false, true)
        );
    });
}


// Update the visible movie cards after saving or removing a movie

function refreshCurrentMovies() {
    const heading = sectionTitle?.textContent || "";

    if (heading === "Recommended Movies") {
        displayMovies(lastSearchMovies, "Recommended Movies", false);
    } else if (heading === "Search Results") {
        displayMovies(lastSearchMovies, "Search Results", true);
    } else if (heading === "Popular Movies") {
        displayMovies(lastSearchMovies, "Popular Movies", true);
    }

    renderWatchlist();
}

function updateWatchlistCount() {
    const countElement = document.getElementById("watchlistCount");

    if (!countElement) return;

    let savedMovies = [];

    try {
        savedMovies = JSON.parse(
            localStorage.getItem("movieFinderWatchlist") || "[]"
        );

        if (!Array.isArray(savedMovies)) {
            savedMovies = [];
        }
    } catch (error) {
        savedMovies = [];
    }

    countElement.textContent = savedMovies.length;
}


// Render saved movies on page load
renderWatchlist();



// Update the watchlist count when the page is ready.
document.addEventListener("DOMContentLoaded", function () {
    updateWatchlistCount();
});



async function loadWatchProviders(movieId) {
    const modalBody = document.getElementById("modalBody");
    if (!modalBody) return;

    const requestedMovieId = String(movieId);

    const section = document.createElement("section");
    section.id = "watchProvidersSection";
    section.className = "watch-providers";
    section.innerHTML = `
        <h3>📺 Where to Watch in India</h3>
        <p class="watch-provider-message">Checking available platforms...</p>
    `;

    const oldSection = modalBody.querySelector("#watchProvidersSection");
    if (oldSection) oldSection.remove();
    modalBody.appendChild(section);

    try {
        const data = await apiRequest(
            `/movie/${movieId}/watch/providers`
        );

        // Do not show results for a different movie's modal.
        if (modalBody.dataset.movieId !== requestedMovieId) return;

        const india = data.results?.IN;
        section.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent = "📺 Where to Watch in India";
        section.appendChild(heading);

        if (!india) {
            const message = document.createElement("p");
            message.className = "watch-provider-message";
            message.textContent =
                "No provider information is available for India.";
            section.appendChild(message);
            return;
        }

        const categories = [
            { key: "flatrate", label: "Stream with a subscription" },
            { key: "free", label: "Free to watch" },
            { key: "ads", label: "Free with ads" },
            { key: "rent", label: "Rent" },
            { key: "buy", label: "Buy" }
        ];

        let foundProviders = false;

        for (const category of categories) {
            const providers = india[category.key];
            if (!Array.isArray(providers) || providers.length === 0) {
                continue;
            }

            foundProviders = true;

            const categoryDiv = document.createElement("div");
            categoryDiv.className = "provider-category";

            const categoryHeading = document.createElement("h4");
            categoryHeading.textContent = category.label;

            const providerList = document.createElement("div");
            providerList.className = "provider-list";

            providers.forEach(provider => {
                // TMDB does not supply a direct movie URL for each provider.
                // Use the official provider website only when we have a
                // known, explicitly mapped URL.
                const providerUrls = {
                    "Netflix": "https://www.netflix.com/",
                    "Amazon Prime Video": "https://www.primevideo.com/",
                    "Prime Video": "https://www.primevideo.com/",
                    "JioHotstar": "https://www.hotstar.com/",
                    "Disney+ Hotstar": "https://www.hotstar.com/",
                    "Apple TV": "https://tv.apple.com/",
                    "YouTube": "https://www.youtube.com/"
                };

                const url = providerUrls[provider.provider_name];
                const item = url
                    ? document.createElement("a")
                    : document.createElement("span");

                item.className = "provider-chip";
                item.textContent = provider.provider_name;

                if (url) {
                    item.href = url;
                    item.target = "_blank";
                    item.rel = "noopener noreferrer";
                    item.title = `Open ${provider.provider_name}`;
                }

                providerList.appendChild(item);
            });

            categoryDiv.append(categoryHeading, providerList);
            section.appendChild(categoryDiv);
        }

        if (!foundProviders) {
            const message = document.createElement("p");
            message.className = "watch-provider-message";
            message.textContent =
                "No streaming, rental, or purchase options were listed for India.";
            section.appendChild(message);
        }

        if (india.link) {
            const watchLink = document.createElement("a");
            watchLink.className = "watch-provider-link";
            watchLink.href = india.link;
            watchLink.target = "_blank";
            watchLink.rel = "noopener noreferrer";
            watchLink.textContent = "View All Watch Options ↗";
            section.appendChild(watchLink);
        }

        const attribution = document.createElement("p");
        attribution.className = "watch-provider-message";
        attribution.style.fontSize = "0.8rem";
        attribution.style.marginTop = "12px";
        attribution.textContent =
            "Availability data powered by JustWatch via TMDB.";
        section.appendChild(attribution);

    } catch (error) {
        if (modalBody.dataset.movieId !== requestedMovieId) return;

        section.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent = "📺 Where to Watch in India";

        const message = document.createElement("p");
        message.className = "watch-provider-message";
        message.textContent = "Could not load streaming options.";

        section.append(heading, message);
        console.error("Watch providers error:", error);
    }
}


