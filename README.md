# 📚 The Ink Chamber

### *A Library of Your Own.*

<p align="center">
  <strong>A personal digital sanctuary for books, thoughts, stories, and literary discoveries.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React"/>
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js"/>
  <img src="https://img.shields.io/badge/Express.js-API-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express"/>
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB"/>
  <img src="https://img.shields.io/badge/Bootstrap-5-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white" alt="Bootstrap"/>
</p>

---

## ✦ Overview

**The Ink Chamber** is a sophisticated full-stack digital library, reading tracker, and literary journal designed for readers who want more than just a place to store their books.

Inspired by the timeless atmosphere of Dark Academia and the elegance of traditional libraries, The Ink Chamber combines an immersive reading experience with modern web technologies.

It provides a centralised space to organise personal book collections, monitor reading progress, preserve memorable quotes, maintain literary journals, establish reading goals, and visualise reading habits through interactive analytics.

Whether you're exploring a new literary world, revisiting an old favourite, or documenting your thoughts after finishing a book, The Ink Chamber gives every reading experience a place of its own.

> *Every book holds a world. Every reader leaves a story.*

## ✦ Features

### 📖 Personal Digital Library

- Organise and manage your personal book collection.
- Add, edit, view, and delete books.
- Store book details, descriptions, authors, genres, ratings, and cover images.
- Search, filter, and sort your collection.
- Track books using different reading statuses.

### 🏛️ Interactive Bookshelf

- Visually appealing bookshelf interface.
- Grid and list viewing modes.
- Elegant book-cover presentation.
- Dedicated book detail pages.
- Recently viewed books.

### 📊 Reading Progress Tracker

- Track current page and total pages.
- Visual reading progress indicators.
- Calculate percentage completion.
- Monitor remaining pages.
- Update reading progress.
- Automatically recognise completed books when the final page is reached.

### 📝 Literary Journal

Maintain a personal journal connected to your reading collection.

- **Notes:** Record personal thoughts and observations.
- **Reviews:** Document your opinions and impressions.
- **Quotes:** Preserve memorable passages and favourite lines.
- Associate journal entries with individual books.
- Edit and delete journal entries.

### 🎯 Reading Goals

- Set annual reading targets.
- Monitor completed books.
- Track progress towards reading goals.
- Visualise your reading achievements.

### 📈 Reading Statistics & Analytics

Explore your reading habits through interactive visualisations.

- Reading activity.
- Monthly reading progress.
- Genre distribution.
- Reading statistics.
- Book completion insights.
- Goal progress.

### 🔍 Book Discovery

Explore books through the Google Books API integration.

- Search by book title.
- Search by author.
- Search using ISBN.
- Explore book information and cover images.
- Discover books to add to your personal library.

The Google Books API key is optional and can be configured through a server-side environment variable.

### ✨ Additional Interactions

- Random Book Picker.
- Theme switching.
- Toast notifications.
- Interactive modals.
- Animated reading progress.
- Confetti celebrations.
- Responsive layouts.

## ✦ Design Philosophy

The Ink Chamber follows a **Dark Academia × Premium Editorial** design language.

The interface combines warm golden accents, elegant typography, subtle shadows, refined layouts, and immersive book-cover presentations.

**Visual highlights:**

- Dark Academia-inspired interface.
- Daylight Paper light theme.
- Elegant typography.
- Warm, muted colour palette.
- Smooth transitions and hover effects.
- Responsive desktop and mobile layouts.
- Minimal yet sophisticated components.

## ✦ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, JavaScript ES6+ |
| Styling | Bootstrap 5, Custom CSS |
| Routing | React Router DOM |
| HTTP Client | Axios |
| Charts | Recharts |
| Icons | Lucide React |
| Animations | Canvas Confetti, CSS Transitions |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Book Discovery | Google Books API |
| Version Control | Git, GitHub |

## ✦ Application Architecture

The project follows a structured full-stack architecture.

```text
the-ink-chamber/
│
├── backend/
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   │   ├── bookController.js
│   │   ├── journalController.js
│   │   ├── goalController.js
│   │   ├── statsController.js
│   │   └── discoveryController.js
│   │
│   ├── middleware/
│   ├── models/
│   │   ├── Book.js
│   │   ├── JournalEntry.js
│   │   └── ReadingGoal.js
│   │
│   ├── routes/
│   ├── utils/
│   └── app.js
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── hooks/
│   ├── pages/
│   ├── services/
│   ├── styles/
│   ├── App.jsx
│   └── main.jsx
│
├── server.js
├── index.html
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## ✦ Database Structure

**Database:** `ink_chamber_db`

The application uses MongoDB Atlas with Mongoose for database management.

| Collection | Purpose |
|---|---|
| `books` | Stores personal book information and reading progress |
| `journalentries` | Stores notes, reviews, and favourite quotes |
| `readinggoals` | Stores annual reading targets and progress |

### Data Persistence

The backend supports two storage modes:

1. **MongoDB Atlas:** Persistent cloud database storage when a valid MongoDB connection is configured.
2. **Local Archive:** Persistent local JSON storage when MongoDB is unavailable or not configured.

The active storage mode can be checked through the health endpoint.

## ✦ Installation & Setup

Follow these instructions to run The Ink Chamber locally.

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- npm
- [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) account (optional for local archive mode)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/jpritam644-ui/the_ink_chamber
```

Navigate into the project:

```bash
cd the-ink-chamber
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory, alongside `package.json`.

Add the following configuration:

```env
PORT=3000
NODE_ENV=development

MONGODB_URI=your_mongodb_atlas_connection_string
```

**Important:**

- Replace the MongoDB placeholder with your actual Atlas connection string.
- The Google Books API key is optional.
- Keep your credentials private.
- Never commit your `.env` file to GitHub.

### 4. Run the Application

Start the development server:

```bash
npm run dev
```

The application will be available at:

**http://localhost:3000**

### 5. Verify the Backend

Open:

```text
http://localhost:3000/api/health
```

Check the response to verify the service and active database storage mode.

### 6. Create a Production Build

```bash
npm run build
```

### 7. Start the Production Server

```bash
npm start
```
## ✦ Security & Reliability

The application includes:

- Environment-based database configuration.
- Server-side API key handling.
- MongoDB ObjectId validation.
- Request validation.
- Express error-handling middleware.
- CORS configuration.
- Persistent local archive fallback.

Do not expose database credentials or private API keys in frontend source code.

## ✦ Screenshots

Add actual application screenshots to a `screenshots/` directory and display them here.

Suggested screenshots:

| Page | Screenshot |
|---|---|
| Dashboard | <img width="1340" height="550" alt="AdobeExpressPhotos_56f3ad9b66474670b0c83d59e1e66ebe_CopyEdited" src="https://github.com/user-attachments/assets/3bd7f9b1-e6ff-46bd-991e-f1c341ba701f" />
 |
| My Library | <img width="1338" height="527" alt="AdobeExpressPhotos_9dc1c4e9a8844761834d7727c3399876_CopyEdited" src="https://github.com/user-attachments/assets/c78d4f9b-7446-4ece-83e7-4d38faecc42d" />
 |
| Bookshelf | <img width="1336" height="550" alt="AdobeExpressPhotos_e529597908c74fd79f47777a180ee33b_CopyEdited" src="https://github.com/user-attachments/assets/ac2696da-2468-40e8-afc1-adf7fbd77ee7" />
 |
| Reading Journal | <img width="1338" height="553" alt="AdobeExpressPhotos_90bf7d49f8584704a90152fa2689008f_CopyEdited" src="https://github.com/user-attachments/assets/e0b014f5-be8f-49bf-9416-8c12371a9b74" />
 |
| Statistics | <img width="1342" height="551" alt="AdobeExpressPhotos_ed2086165be44c9ba0d898365fccdb49_CopyEdited" src="https://github.com/user-attachments/assets/7fd641a8-8299-4c64-814b-cc144bfb952f" />
 |
| Reading Goals | <img width="1339" height="551" alt="AdobeExpressPhotos_855e020322c446ffbf0016b31131eb58_CopyEdited" src="https://github.com/user-attachments/assets/91e080be-9767-42cf-aaf8-ab5ef27ad275" />
 |
| Mobile View | <img width="272" height="520" alt="AdobeExpressPhotos_aeca74eb1208436aace13238060bb2ed_CopyEdited" src="https://github.com/user-attachments/assets/2d7016ca-ebf4-431a-8a78-639a8c99709f" />
 |

## ✦ Future Enhancements

Potential improvements include:

- User authentication and personalised accounts.
- Multi-user library management.
- Advanced reading recommendations.
- Exportable reading reports.
- Book collections and custom categories.
- Enhanced reading history.
- Additional AI-powered literary features.

## ✦ Contributing

Contributions, suggestions, and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test the functionality.
5. Submit a pull request with a clear description.

## ✦ Author

**PRITAM JANA**

GitHub: [jpritam644-ui](https://github.com/jpritam644-ui)

Project: [The Ink Chamber](https://github.com/jpritam644-ui/the_ink_chamber)

---

<p align="center">
  <strong>THE INK CHAMBER</strong>
  <br/>
  <em>A Library of Your Own.</em>
  <br/><br/>
  Made with ☕, curiosity, and a love for books.
</p>
