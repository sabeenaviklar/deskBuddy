# 📚 Desk Buddy – Student Productivity Dashboard

**Desk Buddy** is a React-based student productivity dashboard designed to help learners organize their academic workflow in one place. From tracking course progress and logging study sessions to planning daily timetables, managing tasks, and monitoring leave days, Desk Buddy combines clean UI design with client-side persistence via `localStorage`.

---

## 📖 Project Overview

Students often juggle multiple disconnected tools for schedules, timers, to-do lists, and attendance tracking. **Desk Buddy** brings these essentials together into a single, responsive web application with:
- A centralized **Dashboard** for quick progress visibility across subjects.
- Dedicated productivity modules accessible from a persistent **Sidebar** and **Topbar**.
- Instant **Light / Dark Mode** theming and zero-backend persistence using browser `localStorage`.

---

## ✨ Key Features

- 🔐 **Authentication (`Login` / `Signup`)**: Local user session management stored in `localStorage`.
- 📊 **Dashboard & Course Progress**: Track enrolled subjects, completed lessons, and overall progress percentages.
- ⏱️ **Study Time Tracker**: Built-in Start, Stop, and Reset timer for focused study sessions.
- 📅 **Study Schedule**: Plan daily study timetables with subject tags, custom time slots, day-by-day views, and completion tracking.
- ⚡ **Harry Potter–Themed To-Do Board**: Organize study tasks with a themed task board.
- 🗓️ **Leave Tracker**: Log leave dates with reasons on an interactive monthly calendar, configure total working days, and view leave percentages on a donut chart.
- 🌗 **Dark & Light Mode**: Persistent theme toggle synced with `localStorage`.
- 💾 **Persistent Client Storage**: Progress, schedules, tasks, leaves, and preferences persist across page refreshes via `localStorage`.
- 📱 **Responsive Design**: Adaptive layout for desktop and mobile viewports.

---

## 🧠 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React (`^19.2.3`), Create React App (`react-scripts 5.0.1`) |
| **Styling** | CSS3 (Custom Properties & Dark Mode support) |
| **State & Persistence** | React Hooks (`useState`, `useEffect`) + Browser `localStorage` |
| **Testing** | Jest, React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`) |

---

## 🗺️ Architecture & Workflow Diagrams

### Application Architecture & Navigation Flow

```mermaid
flowchart TD
    Entry["index.js / App.js"] --> Theme["Theme Effect (Light / Dark in localStorage)"]
    Entry --> AuthCheck{"User in localStorage?"}

    AuthCheck -- No --> AuthPages["Login / Signup Pages"]
    AuthPages -- Authenticated --> Dash["Dashboard Layout"]

    AuthCheck -- Yes --> Dash
    Dash --> Topbar["Topbar (User Info & Theme Toggle)"]
    Dash --> Sidebar["Sidebar Navigation"]

    Sidebar --> Home["Dashboard Home & Course Cards"]
    Home --> CourseProg["CourseProgress View"]
    Sidebar --> Time["TimeTracker"]
    Sidebar --> Schedule["StudySchedule"]
    Sidebar --> Todo["TodoBoard"]
    Sidebar --> Leave["LeaveTracker"]
    Sidebar --> Contact["Contact Page"]
```

### Data & Persistence Flow

```mermaid
flowchart LR
    User["User Action (Input / Click / Toggle)"] --> State["React Component State"]
    State --> UI["Updated Dashboard UI & Charts"]
    State --> Effect["useEffect Hook"]
    Effect --> Storage["Browser localStorage"]
    Storage -- "On Page Load / Refresh" --> State
```

---

## 🚀 Preview

| Dashboard | Time Tracker |
| :---: | :---: |
| ![Dashboard Screenshot](./src/assets/homepage.png) | ![Time Tracker Screenshot](./src/assets/timetracker.png) |

| To-Do Board | Leave Tracker |
| :---: | :---: |
| ![To-Do Board Screenshot](./src/assets/todo.png) | ![Leave Tracker Screenshot](./src/assets/leavetracker.png) |

---

## 📂 Project Structure

```text
deskBuddy/
├── public/                     # Static assets (index.html, favicon, manifest)
├── src/
│   ├── assets/                 # Screenshots and illustrations
│   │   ├── homepage.png
│   │   ├── illustration.png
│   │   ├── leavetracker.png
│   │   ├── timetracker.png
│   │   └── todo.png
│   ├── components/             # Reusable UI components
│   │   ├── CourseCard.js
│   │   ├── CourseProgress.js
│   │   ├── ProgressCard.js
│   │   ├── Sidebar.js
│   │   ├── SubjectCard.js
│   │   ├── TaskCard.js
│   │   ├── TodoBoard.js
│   │   └── Topbar.js
│   ├── pages/                  # Page-level views and tests
│   │   ├── Auth.js
│   │   ├── Contact.js
│   │   ├── CourseProgress.js
│   │   ├── Dashboard.js
│   │   ├── Dashboard.test.js
│   │   ├── LeaveTracker.js
│   │   ├── Login.js
│   │   ├── Signup.js
│   │   ├── StudySchedule.js
│   │   ├── StudySchedule.test.js
│   │   ├── TimeTracker.js
│   │   └── TodoBoard.js
│   ├── App.js                  # Root component (auth routing & theme state)
│   ├── App.css                 # Application styles & responsive rules
│   ├── App.test.js             # Root app tests
│   ├── index.js                # React entry point
│   └── index.css               # Global base styles
├── .gitignore                  # Git ignored files
├── package.json                # Dependencies and npm scripts
└── README.md                   # Project documentation
```

---

## 🛠️ Installation & Local Setup

### Prerequisites
- **Node.js** (v16 or higher recommended) and **npm**

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/sabeenaviklar/deskBuddy.git
   cd deskBuddy
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Runs the app in development mode at `http://localhost:3000`. |
| `npm test` | Launches the Jest test runner in interactive watch mode. |
| `npm test -- --watchAll=false` | Runs all test suites once (useful for CI/pre-PR checks). |
| `npm run build` | Builds the production-ready bundle into the `build/` folder. |

---

## 🤝 Contributing

Contributions are welcome! To contribute to **Desk Buddy**:

1. **Fork** the repository on GitHub.
2. **Clone** your fork locally and add the upstream remote:
   ```bash
   git clone https://github.com/<your-username>/deskBuddy.git
   cd deskBuddy
   git remote add upstream https://github.com/sabeenaviklar/deskBuddy.git
   ```
3. **Create a new branch** for your feature, fix, or documentation update:
   ```bash
   git checkout -b docs/your-branch-name
   ```
4. **Make your changes** and verify tests and build pass:
   ```bash
   npm test -- --watchAll=false
   npm run build
   ```
5. **Commit your changes** with a clear, descriptive message:
   ```bash
   git add .
   git commit -m "docs: describe your change"
   ```
6. **Push** to your fork and open a **Pull Request** against `sabeenaviklar/deskBuddy:main`, referencing the related issue (e.g., `Closes #<issue-number>`).

---

## 👩‍🎓 Authors

Created with ❤️ by **Sabeena** — built to bridge the gap between UI design and frontend logic, especially for engineering students.
