# Real-Time Collaboration App

This is a modern, real-time collaboration application built with React, Vite, and TypeScript. It provides a rich, interactive workspace where users can communicate and work together through video, a shared whiteboard, and synchronized notes.

## ✨ Key Features

*   **Video Conferencing:** High-quality video and audio calls powered by Agora.
*   **Collaborative Whiteboard:** An infinite canvas for drawing and brainstorming, powered by tldraw.
*   **Shared Notes:** A rich-text editor for taking notes that are synchronized in real-time.
*   **Real-time Presence:** See who's online and view their live cursors, powered by Liveblocks.
*   **Screen Sharing:** Share your screen with other participants in the room.
*   **Modern UI:** A sleek and responsive user interface built with shadcn/ui and Tailwind CSS.

## 🚀 Tech Stack

*   **Frontend:** React, Vite, TypeScript
*   **Real-Time Collaboration:**
    *   **Liveblocks:** For real-time whiteboard
    *   **Agora:** For real-time video, audio, screen sharing, notes and room management.
*   **Whiteboard:** tldraw
*   **Styling:** Tailwind CSS, shadcn/ui, Radix UI
*   **Linting & Formatting:** ESLint

## 🏁 Getting Started

Follow these steps to get the development environment up and running.

### Prerequisites

*   [Node.js](https://nodejs.org/en/) (v18 or later)
*   [npm](https://www.npmjs.com/) (comes with Node.js)

### 1. Clone the Repository

```bash
git clone <<the repo>>
cd collaboration-app
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

This project requires API keys from Liveblocks and Agora.

1.  Create a `.env` file in the root of the project.
2.  Follow the detailed instructions in the **[API Keys Setup Guide](./docs/API_KEYS_SETUP.md)** to get your keys and configure the file.

### 4. Run the Development Server

Once your `.env` file is set up, you can start the application.

```bash
npm run dev
```

The application will be available at `http://localhost:5173` (or the next available port).

## 📚 Full Documentation

For a deeper dive into the project's component structure, and developer guides, please refer to the full documentation in the `/docs` directory.

*   **[Developer Guide](./docs/DEVELOPER_GUIDE.md)**
*   **[API Keys Setup](./docs/API_KEYS_SETUP.md)**