# The Ink Chamber — A Library of Your Own

A personal digital library, reading tracker, and literary journal built with the MERN stack (MongoDB Atlas, Mongoose, Express.js, React, Bootstrap 5, Recharts, and Lucide React).

## Architecture

- **Frontend (`src/`)**: React 19 (ES6+ JSX), React Router DOM, Bootstrap 5, Custom Dark Academia & Daylight Paper CSS (`src/styles/theme.css`), Axios (`src/services/api.js`), Recharts, Context providers (`ThemeContext`, `ToastContext`, `LibraryContext`), and `canvas-confetti`.
- **Backend (`server.js` & `backend/`)**: Express.js REST API, Mongoose models (`Book`, `JournalEntry`, `ReadingGoal`) connected to MongoDB Atlas (`ink_chamber_db`) with automatic validation, ObjectId checks, error handling, and a persistent local JSON archive fallback (`.data/ink_chamber_db.json`) when `MONGODB_URI` is not yet configured.

## Key API Endpoints

- `GET /api/health` — Database & service status
- `GET/POST /api/books`, `GET/PUT/DELETE /api/books/:id` — Full book CRUD & auto-completion at final page
- `GET/POST /api/journal`, `PUT/DELETE /api/journal/:id` — Reading notes, reviews, and quotes
- `GET/POST /api/goals`, `PUT /api/goals/:id` — Annual reading goals
- `GET /api/stats`, `GET /api/stats/reading-activity`, `GET /api/stats/genres` — Real-data analytics

## Environment Variables

Configure these in `.env` (or AI Studio Secrets):

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/ink_chamber_db
```

## Running Locally

```bash
npm install
npm run dev       # Starts Express + Vite on http://localhost:3000
npm run build     # Builds production frontend into dist/
npm start         # Runs production Express server
```
