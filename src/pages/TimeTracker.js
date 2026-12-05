import { useState, useRef, useEffect } from "react";

const POMODORO_SECONDS = 25 * 60;

function safeParseJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function TimeTracker() {
  /* ================= USER ================= */
  const storedUser = safeParseJSON("user", null);
  const userName = storedUser?.name || "User";

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good Morning";
    if (h < 18) return "Good Afternoon";
    return "Good Evening";
  };

  /* ================= STATE ================= */
  const [mode, setMode] = useState("stopwatch"); // "stopwatch" | "pomodoro"
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionLabel, setSessionLabel] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [sessions, setSessions] = useState(() =>
    safeParseJSON("sessions", [])
  );

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const modeRef = useRef(mode);
  const labelRef = useRef(sessionLabel);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    labelRef.current = sessionLabel;
  }, [sessionLabel]);

  /* ================= CLEANUP INTERVAL ON UNMOUNT ================= */
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  /* ================= LOAD SAVED TIMER ================= */
  useEffect(() => {
    const savedStart = Number(localStorage.getItem("runningStart"));
    const savedMode = localStorage.getItem("runningMode") || "stopwatch";

    if (savedStart && !Number.isNaN(savedStart) && savedStart > 0) {
      const elapsed = Math.max(0, Math.floor((Date.now() - savedStart) / 1000));
      setMode(savedMode);
      modeRef.current = savedMode;
      startTimeRef.current = savedStart;

      if (savedMode === "pomodoro") {
        const remaining = Math.max(0, POMODORO_SECONDS - elapsed);
        setSeconds(remaining);
        if (remaining > 0) {
          beginInterval(savedMode);
        } else {
          localStorage.removeItem("runningStart");
          localStorage.removeItem("runningMode");
          setStatusMessage("Pomodoro session completed!");
        }
      } else {
        setSeconds(elapsed);
        beginInterval(savedMode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ================= SAVE SESSIONS ================= */
  useEffect(() => {
    localStorage.setItem("sessions", JSON.stringify(sessions));
  }, [sessions]);

  /* ================= FORMAT TIME ================= */
  const formatTime = (total) => {
    const safeTotal = Math.max(0, total);
    const h = Math.floor(safeTotal / 3600);
    const m = Math.floor((safeTotal % 3600) / 60);
    const s = safeTotal % 60;

    return `${String(h).padStart(2, "0")} : ${String(m).padStart(
      2,
      "0"
    )} : ${String(s).padStart(2, "0")}`;
  };

  /* ================= SESSION LOGGING ================= */
  const recordSession = (startMs, endMs, explicitDuration = null) => {
    const duration =
      explicitDuration !== null
        ? explicitDuration
        : Math.floor((endMs - startMs) / 1000);

    if (duration <= 0) return;

    const startTime = new Date(startMs);
    const endTime = new Date(endMs);
    const trimmedLabel = labelRef.current.trim();

    const newSession = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      duration,
      mode: modeRef.current,
      label: trimmedLabel || (modeRef.current === "pomodoro" ? "Pomodoro Focus" : "Study Session"),
      start: startTime.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      end: endTime.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setSessions((prev) => [newSession, ...prev]);
  };

  /* ================= TIMER ================= */
  const beginInterval = (activeMode) => {
    if (timerRef.current) return;
    setIsRunning(true);

    timerRef.current = setInterval(() => {
      if (activeMode === "pomodoro") {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const remaining = Math.max(0, POMODORO_SECONDS - elapsed);
        setSeconds(remaining);

        if (remaining <= 0) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          setIsRunning(false);
          localStorage.removeItem("runningStart");
          localStorage.removeItem("runningMode");
          recordSession(startTimeRef.current, Date.now(), POMODORO_SECONDS);
          startTimeRef.current = null;
          setStatusMessage("🎉 Pomodoro 25m focus session completed!");
        }
      } else {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setSeconds(elapsed);
      }
    }, 1000);
  };

  const start = () => {
    if (timerRef.current) return;

    setStatusMessage("");
    const now = Date.now();
    startTimeRef.current = now;
    localStorage.setItem("runningStart", String(now));
    localStorage.setItem("runningMode", mode);

    if (mode === "pomodoro" && seconds <= 0) {
      setSeconds(POMODORO_SECONDS);
    }

    beginInterval(mode);
  };

  const stop = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);

    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningMode");

    if (startTimeRef.current) {
      recordSession(startTimeRef.current, Date.now());
      startTimeRef.current = null;
    }

    setSeconds(mode === "pomodoro" ? POMODORO_SECONDS : 0);
  };

  const reset = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);
    startTimeRef.current = null;
    setStatusMessage("");
    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningMode");
    setSeconds(mode === "pomodoro" ? POMODORO_SECONDS : 0);
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRunning(false);
    startTimeRef.current = null;
    setStatusMessage("");
    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningMode");
    setMode(nextMode);
    setSeconds(nextMode === "pomodoro" ? POMODORO_SECONDS : 0);
  };

  const deleteSession = (id) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const clearSessions = () => {
    setSessions([]);
  };

  /* ================= DAILY TOTAL ================= */
  const totalToday = sessions.reduce((acc, s) => acc + (Number(s.duration) || 0), 0);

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

        {/* MODE SWITCHER */}
        <div className="mode-toggle" role="group" aria-label="Timer Mode">
          <button
            type="button"
            className={`mode-btn ${mode === "stopwatch" ? "active" : ""}`}
            onClick={() => switchMode("stopwatch")}
          >
            ⏱ Stopwatch
          </button>
          <button
            type="button"
            className={`mode-btn ${mode === "pomodoro" ? "active" : ""}`}
            onClick={() => switchMode("pomodoro")}
          >
            🍅 Pomodoro (25m)
          </button>
        </div>

        <div className={`status ${isRunning ? "running" : "stopped"}`}>
          {isRunning
            ? mode === "pomodoro"
              ? "● Focusing (Pomodoro)"
              : "● Tracking Time"
            : "● Stopped"}
        </div>

        {statusMessage && (
          <div className="tracker-alert" role="status">
            {statusMessage}
          </div>
        )}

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

        <div className="session-label-row">
          <input
            type="text"
            className="session-label-input"
            placeholder="What are you studying? (e.g. Mathematics)"
            aria-label="Session label"
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
          />
        </div>

        <div className="controls">
          {!isRunning ? (
            <button type="button" className="primary-btn" onClick={start}>
              ▶ Start
            </button>
          ) : (
            <button type="button" className="primary-btn" onClick={stop}>
              ⏹ Stop &amp; Save
            </button>
          )}

          <button type="button" className="secondary-btn" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      {/* SESSION PANEL */}
      <div className="session-card">
        <div className="session-header">
          <h3>Today's Sessions</h3>
          {sessions.length > 0 && (
            <button
              type="button"
              className="clear-sessions-btn"
              onClick={clearSessions}
            >
              Clear All
            </button>
          )}
        </div>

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
              <div className="session-info">
                <span className="session-name">
                  {s.mode === "pomodoro" ? "🍅" : "⏱"} {s.label || "Study Session"}
                </span>
                <small className="session-range">
                  {s.start} — {s.end}
                </small>
              </div>
              <div className="session-actions">
                <span>{formatTime(s.duration)}</span>
                <button
                  type="button"
                  className="delete-session-btn"
                  aria-label="Delete session"
                  onClick={() => deleteSession(s.id)}
                >
                  ×
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default TimeTracker;
