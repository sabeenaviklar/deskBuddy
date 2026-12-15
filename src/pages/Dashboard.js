import { useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import TimeTracker from "./TimeTracker";
import LeaveTracker from "./LeaveTracker";
import TodoBoard from "./TodoBoard";
import CourseCard from "../components/CourseCard";
import CourseProgress from "../components/CourseProgress";
import ContactPage from "./Contact";
import StudySchedule from "./StudySchedule";

/* ================= LOCAL STORAGE HELPER ================= */

const getStorageData = (key, fallback) => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch {
    return fallback;
  }
};

/* ================= DATE HELPERS ================= */

const getTodayDate = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getTodayName = () => {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });
};

/* ================= FORMAT STUDY TIME ================= */

const formatStudyTime = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
};

/**
 * Dashboard main component.
 */
function Dashboard({ setUser, darkMode, setDarkMode }) {
  const [view, setView] = useState("dashboard");
  const [, forceUpdate] = useState(0);
  const [activeCourse, setActiveCourse] = useState(null);

  const user = getStorageData("user", {});

  /* ================= STUDY TIME ================= */

  const sessions = getStorageData("sessions", []);

  const today = getTodayDate();

  const todaySessions = sessions.filter(
    (session) => session.date === today
  );

  const totalStudySeconds = todaySessions.reduce(
    (total, session) => total + (Number(session.duration) || 0),
    0
  );

  /* ================= STUDY SCHEDULE PROGRESS ================= */

  const schedule = getStorageData(
    "deskbuddy_study_schedule",
    []
  );

  const todayName = getTodayName();

  const todaySchedule = schedule.filter(
    (session) => session.day === todayName
  );

  const completedSchedule = todaySchedule.filter(
    (session) => session.completed
  );

  const scheduleProgress =
    todaySchedule.length > 0
      ? Math.round(
          (completedSchedule.length / todaySchedule.length) * 100
        )
      : 0;

  /* ================= TASK PROGRESS ================= */

  const tasks = getStorageData("hp_tasks", []);

  const completedTasks = tasks.filter(
    (task) => task.status === "done"
  );

  const totalTasks = tasks.length;

  /* ================= COURSE PROGRESS ================= */

  const getCourseProgress = (courseName, totalLessons) => {
    const data = getStorageData(
      `course_${courseName}_summary`,
      {}
    );

    return {
      completed: data?.completedLessons || 0,
      lessons: data?.totalLessons || totalLessons,
      progress: data?.progress || 0,
    };
  };

  const openCourse = (course) => {
    setActiveCourse(course);
  };

  return (
    <div className="layout">

      <Sidebar
        currentView={view}
        setView={(v) => {
          setView(v);
          setActiveCourse(null);
        }}
        logout={() => {
          localStorage.removeItem("user");
          setUser(null);
        }}
      />

      <main className="main">

        <Topbar
          user={user}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />

        {/* ================= COURSE PROGRESS PAGE ================= */}

        {activeCourse && (
          <CourseProgress
            course={activeCourse}
            goBack={() => {
              setActiveCourse(null);
              forceUpdate((n) => n + 1);
            }}
          />
        )}

        {/* ================= DASHBOARD HOME ================= */}

        {!activeCourse && view === "dashboard" && (
          <>
            <div className="welcome">
              <h1>
                Welcome back, {user?.name} 👋
              </h1>

              <p>
                Always stay updated in your Desk Buddy
              </p>
            </div>

            {/* ================= DASHBOARD CARDS ================= */}

            <div className="cards">

              {/* STUDY TIME */}

              <div className="card">
                <h2>
                  {formatStudyTime(totalStudySeconds)}
                </h2>

                <span>Study Today</span>
              </div>

              {/* STUDY SCHEDULE PROGRESS */}

              <div className="card">
                <h2>{scheduleProgress}%</h2>

                <span>Study Progress</span>
              </div>

              {/* TASK PROGRESS */}

              <div className="card">
                <h2>
                  {completedTasks.length} / {totalTasks}
                </h2>

                <span>Completed Tasks</span>
              </div>

            </div>

            {/* ================= COURSES ================= */}

            <h2>My Courses</h2>

            <div className="courses-grid">

              <CourseCard
                title="Mathematics"
                {...getCourseProgress("Mathematics", 20)}
                image="https://images.unsplash.com/photo-1509228468518-180dd4864904"
                onContinue={openCourse}
              />

              <CourseCard
                title="Physics"
                {...getCourseProgress("Physics", 18)}
                image="https://t3.ftcdn.net/jpg/01/97/49/40/360_F_197494079_U9dM6IxEBzdUmrhe3DFxyi8L0aFGtQME.jpg"
                onContinue={openCourse}
              />

              <CourseCard
                title="PPS"
                {...getCourseProgress("PPS", 6)}
                image="https://images.unsplash.com/photo-1515879218367-8466d910aaa4"
                onContinue={openCourse}
              />

              <CourseCard
                title="BEE"
                {...getCourseProgress("BEE", 22)}
                image="https://play-lh.googleusercontent.com/Nw1chszQ6BOtLJYQEI8cySx3a6muFCb5yL1O49Btmxv7mfd_IWexKur4gkkrfdYKJDG_"
                onContinue={openCourse}
              />

            </div>
          </>
        )}

        {/* ================= OTHER VIEWS ================= */}

        {!activeCourse && view === "schedule" && <StudySchedule />}

        {!activeCourse && view === "time" && <TimeTracker />}

        {!activeCourse && view === "todo" && <TodoBoard />}

        {!activeCourse && view === "leave" && <LeaveTracker />}

        {!activeCourse && view === "Contact" && <ContactPage />}

      </main>
    </div>
  );
}

export default Dashboard;