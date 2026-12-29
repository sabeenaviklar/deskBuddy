import { useState, useRef, useEffect } from "react";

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
  const [savedTimer] = useState(() => {
    const start = Number(localStorage.getItem("runningStart"));
    const elapsed = Number(localStorage.getItem("runningElapsed"));
    return {
      start: Number.isFinite(start) && start > 0 && start <= Date.now() ? start : null,
      elapsed: Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0,
    };
  });
  const [seconds, setSeconds] = useState(() =>
    savedTimer.start
      ? savedTimer.elapsed + Math.floor((Date.now() - savedTimer.start) / 1000)
      : 0
  );
  const [isRunning, setIsRunning] = useState(Boolean(savedTimer.start));
  const [sessions, setSessions] = useState(
    JSON.parse(localStorage.getItem("sessions")) || []
  );

  const startTimeRef = useRef(savedTimer.start);
  const elapsedBeforeStartRef = useRef(savedTimer.elapsed);

  /* ================= UPDATE RUNNING TIMER ================= */
  useEffect(() => {
    if (!isRunning) return;

    const timer = setInterval(() => {
      const elapsed = Math.max(0, Math.floor((Date.now() - startTimeRef.current) / 1000));
      setSeconds(elapsedBeforeStartRef.current + elapsed);
    }, 1000);

    return () => clearInterval(timer);
  }, [isRunning]);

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
    if (isRunning) return;

    elapsedBeforeStartRef.current = seconds;
    startTimeRef.current = Date.now();
    localStorage.setItem("runningStart", startTimeRef.current);
    localStorage.setItem("runningElapsed", seconds);
    setIsRunning(true);
  };

  const stop = () => {
    if (!startTimeRef.current) return;
    setIsRunning(false);

    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningElapsed");

    const end = new Date();
    const startTime = new Date(startTimeRef.current);

    const duration = Math.floor(
      (end.getTime() - startTime.getTime()) / 1000
    );
    setSeconds(elapsedBeforeStartRef.current + Math.max(0, duration));
    startTimeRef.current = null;

    if (duration > 0) {
      const newSession = {
        id: Date.now(),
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
    startTimeRef.current = null;
    elapsedBeforeStartRef.current = 0;
    setSeconds(0);
    setIsRunning(false);
    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningElapsed");
  };

  /* ================= DAILY TOTAL ================= */

  const totalToday = sessions.reduce((acc, s) => acc + s.duration, 0);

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

        {sessions.length === 0 ? (
          <p className="empty">
            Start tracking to record your first session 🚀
          </p>
        ) : (
          sessions.map((s) => (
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
