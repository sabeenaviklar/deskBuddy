import { useState, useRef, useEffect, useCallback } from "react";

function getLocalDate(timestamp) {
  const date = new Date(timestamp);

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function TimeTracker() {
  /* ================= USER ================= */

  const storedUser = JSON.parse(localStorage.getItem("user"));
  const userName = storedUser?.name || "User";

  const getGreeting = () => {
    const hour = new Date().getHours();

    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";

    return "Good Evening";
  };

  /* ================= STATE ================= */

  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("sessions"));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [today, setToday] = useState(() => getLocalDate(Date.now()));

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);

  /* ================= START TIMER ================= */

  const start = useCallback((startedAt = Date.now()) => {
    if (timerRef.current !== null) return;

    startTimeRef.current = startedAt;

    localStorage.setItem("runningStart", String(startedAt));

    setIsRunning(true);

    const updateElapsed = () => {
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - startedAt) / 1000)
      );

      setSeconds(elapsed);
    };

    updateElapsed();

    timerRef.current = setInterval(updateElapsed, 1000);
  }, []);

  /* ================= RESTORE TIMER ================= */

  useEffect(() => {
    const savedStart = Number(localStorage.getItem("runningStart"));

    if (savedStart > 0 && savedStart <= Date.now()) {
      start(savedStart);
    }

    return () => {
      clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [start]);

  /* ================= SAVE SESSIONS ================= */

  useEffect(() => {
    localStorage.setItem("sessions", JSON.stringify(sessions));
  }, [sessions]);

  /* ================= TRACK LOCAL DATE ================= */

  useEffect(() => {
    const interval = setInterval(() => {
      setToday(getLocalDate(Date.now()));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  /* ================= FORMAT TIME ================= */

  const formatTime = (total) => {
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = Math.floor(total % 60);

    return [
      String(hours).padStart(2, "0"),
      String(minutes).padStart(2, "0"),
      String(secs).padStart(2, "0"),
    ].join(" : ");
  };

  /* ================= STOP TIMER ================= */

  const stop = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;

    setIsRunning(false);

    localStorage.removeItem("runningStart");

    if (startTimeRef.current === null) return;

    const end = new Date();
    const startTime = new Date(startTimeRef.current);

    const duration = Math.max(
      0,
      Math.floor((end.getTime() - startTime.getTime()) / 1000)
    );

    setSeconds(duration);

    if (duration > 0) {
      const newSession = {
        id: Date.now(),
        duration,
        date: getLocalDate(startTime.getTime()),
        startedAt: startTime.getTime(),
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

    startTimeRef.current = null;
  };

  /* ================= RESET TIMER ================= */

  const reset = () => {
    clearInterval(timerRef.current);

    timerRef.current = null;
    startTimeRef.current = null;

    setSeconds(0);
    setIsRunning(false);

    localStorage.removeItem("runningStart");
  };

  /* ================= DAILY TOTAL ================= */

  const todaysSessions = sessions.filter(
    (session) => session.date === today
  );

  const totalToday = todaysSessions.reduce(
    (total, session) => total + session.duration,
    0
  );

  /* ================= CLOCK ANGLES ================= */

  const secondAngle = (seconds % 60) * 6;
  const minuteAngle = ((seconds / 60) % 60) * 6;
  const hourAngle = ((seconds / 3600) % 12) * 30;

  /* ================= UI ================= */

  return (
    <div className="tracker-container">
      <div className="tracker-card">
        <h3 className="greeting">
          {getGreeting()}, {userName} 👋
        </h3>

        <h2 className="tracker-title">Track Your Time</h2>

        <div className={`status ${isRunning ? "running" : "stopped"}`}>
          {isRunning ? "● Tracking Time" : "● Stopped"}
        </div>

        {/* Analog Clock */}

        <svg
          width="220"
          height="220"
          viewBox="0 0 200 200"
          role="img"
          aria-label="Study timer clock"
        >
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="white"
            stroke="#296374"
            strokeWidth="8"
          />

          <line
            x1="100"
            y1="100"
            x2="100"
            y2="55"
            stroke="#296374"
            strokeWidth="6"
            transform={`rotate(${hourAngle},100,100)`}
          />

          <line
            x1="100"
            y1="100"
            x2="100"
            y2="40"
            stroke="#629FAD"
            strokeWidth="4"
            transform={`rotate(${minuteAngle},100,100)`}
          />

          <line
            x1="100"
            y1="105"
            x2="100"
            y2="30"
            stroke="#e11d48"
            strokeWidth="2"
            transform={`rotate(${secondAngle},100,100)`}
          />

          <circle
            cx="100"
            cy="100"
            r="4"
            fill="#296374"
          />
        </svg>

        {/* Digital Timer */}

        <h1 className="time-display">{formatTime(seconds)}</h1>

        {/* Controls */}

        <div className="controls">
          {!isRunning ? (
            <button
              className="primary-btn"
              onClick={() => start()}
            >
              ▶ Start
            </button>
          ) : (
            <button
              className="primary-btn"
              onClick={stop}
            >
              ⏸ Pause
            </button>
          )}

          <button
            className="secondary-btn"
            onClick={reset}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Today's Sessions */}

      <div className="session-card">
        <h3>Today's Sessions</h3>

        <div className="daily-total">
          Total Today: <strong>{formatTime(totalToday)}</strong>
        </div>

        {todaysSessions.length === 0 ? (
          <p className="empty">
            Start tracking to record your first session 🚀
          </p>
        ) : (
          todaysSessions.map((session) => (
            <div
              key={session.id}
              className="session-item"
            >
              ⏱ {session.start} — {session.end}

              <span>{formatTime(session.duration)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default TimeTracker;