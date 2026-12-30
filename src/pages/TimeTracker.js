import { useState, useRef, useEffect } from "react";

/**
 * Formats a Date object as a local YYYY-MM-DD calendar date key.
 * @param {Date} [date=new Date()] - Date to format in local time.
 * @returns {string} Local date string formatted as YYYY-MM-DD.
 */
export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a stored session belongs to the given local YYYY-MM-DD date.
 * Returns false safely for legacy or malformed sessions without a valid date.
 * @param {object} session - Stored study session object.
 * @param {string} targetDateKey - Local YYYY-MM-DD date string to match.
 * @returns {boolean} True when the session date matches targetDateKey.
 */
export function isSessionOnDate(session, targetDateKey) {
  if (!session || typeof session.date !== "string" || !session.date) {
    return false;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
    return session.date === targetDateKey;
  }

  const parsed = new Date(session.date);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return getLocalDateKey(parsed) === targetDateKey;
}

const loadStoredSessions = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem("sessions"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function TimeTracker() {
  /* ================= USER ================= */
  const storedUser = JSON.parse(localStorage.getItem("user"));
  const userName = storedUser?.name || "User";

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good Morning";
    if (h < 18) return "Good Afternoon";
    return "Good Evening";
  };

  /* ================= STATE ================= */
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessions, setSessions] = useState(loadStoredSessions);

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);

  /* ================= LOAD SAVED TIMER ================= */
  useEffect(() => {
    const savedStart = localStorage.getItem("runningStart");

    if (savedStart) {
      const diff = Math.floor((Date.now() - Number(savedStart)) / 1000);
      setSeconds(diff);
      start(); // auto resume
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  /* ================= SAVE SESSIONS ================= */
  useEffect(() => {
    localStorage.setItem("sessions", JSON.stringify(sessions));
  }, [sessions]);

  /* ================= FORMAT TIME ================= */
  const formatTime = (total) => {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    return `${String(h).padStart(2, "0")} : ${String(m).padStart(
      2,
      "0"
    )} : ${String(s).padStart(2, "0")}`;
  };

  /* ================= TIMER ================= */

  const start = () => {
    if (timerRef.current) return;

    setIsRunning(true);
    startTimeRef.current = Date.now();
    localStorage.setItem("runningStart", startTimeRef.current);

    timerRef.current = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
  };

  const stop = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRunning(false);

    localStorage.removeItem("runningStart");

    const end = new Date();
    const startTime = new Date(startTimeRef.current);

    const duration = Math.floor(
      (end.getTime() - startTime.getTime()) / 1000
    );

    if (duration > 0) {
      const newSession = {
        id: Date.now(),
        date: getLocalDateKey(end),
        duration,
        start: startTime.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        end: end.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setSessions((prev) => [newSession, ...prev]);
    }
  };

  const reset = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setSeconds(0);
    setIsRunning(false);
    localStorage.removeItem("runningStart");
  };

  /* ================= DAILY TOTAL ================= */

  const todayDate = getLocalDateKey();
  const todaySessions = sessions.filter((s) => isSessionOnDate(s, todayDate));
  const totalToday = todaySessions.reduce(
    (acc, s) => acc + (Number(s?.duration) || 0),
    0
  );

  /* ================= CLOCK ANGLES ================= */
  const secondAngle = (seconds % 60) * 6;
  const minuteAngle = ((seconds / 60) % 60) * 6;
  const hourAngle = ((seconds / 3600) % 12) * 30;

  /* ================= UI ================= */

  return (
    <div className="tracker-container">
      {/* MAIN CARD */}
      <div className="tracker-card">
        <h3 className="greeting">
          {getGreeting()}, {userName} 👋
        </h3>

        <h2 className="tracker-title">Track Your Time</h2>

        <div className={`status ${isRunning ? "running" : "stopped"}`}>
          {isRunning ? "● Tracking Time" : "● Stopped"}
        </div>

        {/* CLOCK */}
        <svg width="220" height="220" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="white" stroke="#296374" strokeWidth="8" />

          <line x1="100" y1="100" x2="100" y2="55"
            stroke="#296374" strokeWidth="6"
            transform={`rotate(${hourAngle},100,100)`} />

          <line x1="100" y1="100" x2="100" y2="40"
            stroke="#629FAD" strokeWidth="4"
            transform={`rotate(${minuteAngle},100,100)`} />

          <line x1="100" y1="105" x2="100" y2="30"
            stroke="#e11d48" strokeWidth="2"
            transform={`rotate(${secondAngle},100,100)`} />
        </svg>

        <h1 className="time-display">{formatTime(seconds)}</h1>

        <div className="controls">
          {!isRunning ? (
            <button className="primary-btn" onClick={start}>
              ▶ Start
            </button>
          ) : (
            <button className="primary-btn" onClick={stop}>
              ⏸ Pause
            </button>
          )}

          <button className="secondary-btn" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      {/* SESSION PANEL */}
      <div className="session-card">
        <h3>Today's Sessions</h3>

        <div className="daily-total">
          Total Today: <strong>{formatTime(totalToday)}</strong>
        </div>

        {todaySessions.length === 0 ? (
          <p className="empty">
            Start tracking to record your first session 🚀
          </p>
        ) : (
          todaySessions.map((s) => (
            <div key={s.id} className="session-item">
              ⏱ {s.start} — {s.end}
              <span>{formatTime(s.duration)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default TimeTracker;