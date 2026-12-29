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
  const [mode, setMode] = useState("stopwatch"); // stopwatch | focus | shortBreak | longBreak
  const [customMinutes, setCustomMinutes] = useState({
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
  });

  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessions, setSessions] = useState(
    JSON.parse(localStorage.getItem("sessions")) || []
  );

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);

  /* ================= LOAD SAVED TIMER ================= */
  useEffect(() => {
    const savedStart = localStorage.getItem("runningStart");

    if (savedStart && mode === "stopwatch") {
      const diff = Math.floor((Date.now() - Number(savedStart)) / 1000);
      setSeconds(diff);
      start();
    }
  }, []);

  /* ================= SAVE SESSIONS ================= */
  useEffect(() => {
    localStorage.setItem("sessions", JSON.stringify(sessions));
  }, [sessions]);

  /* ================= CLEANUP ================= */
  useEffect(() => {
    return () => clearInterval(timerRef.current);
  }, []);

  /* ================= FORMAT TIME ================= */
  const formatTime = (total) => {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    if (mode !== "stopwatch") {
      return `${String(m).padStart(2, "0")} : ${String(s).padStart(2, "0")}`;
    }

    return `${String(h).padStart(2, "0")} : ${String(m).padStart(
      2,
      "0"
    )} : ${String(s).padStart(2, "0")}`;
  };

  /* ================= MODE SWITCH ================= */
  const switchMode = (newMode) => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRunning(false);
    localStorage.removeItem("runningStart");
    setMode(newMode);

    if (newMode === "stopwatch") {
      setSeconds(0);
    } else {
      setSeconds(customMinutes[newMode] * 60);
    }
  };

  const handleDurationChange = (e) => {
    const val = Math.max(1, Math.min(120, Number(e.target.value) || 1));
    setCustomMinutes((prev) => ({ ...prev, [mode]: val }));
    if (!isRunning) {
      setSeconds(val * 60);
    }
  };

  /* ================= TIMER ================= */
  const saveCompletedSession = (durationInSec, label) => {
    if (durationInSec <= 0) return;

    const end = new Date();
    const startTime = startTimeRef.current
      ? new Date(startTimeRef.current)
      : new Date(end.getTime() - durationInSec * 1000);

    const newSession = {
      id: Date.now(),
      label,
      duration: durationInSec,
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
  };

  const start = () => {
    if (timerRef.current) return;

    if (mode !== "stopwatch" && seconds <= 0) {
      setSeconds(customMinutes[mode] * 60);
    }

    setIsRunning(true);
    startTimeRef.current = Date.now();

    if (mode === "stopwatch") {
      localStorage.setItem("runningStart", startTimeRef.current);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            timerRef.current = null;
            setIsRunning(false);

            const sessionLabel =
              mode === "focus"
                ? "Pomodoro Focus"
                : mode === "shortBreak"
                ? "Short Break"
                : "Long Break";

            if (mode === "focus") {
              saveCompletedSession(customMinutes[mode] * 60, sessionLabel);
            }

            alert(`⏰ ${sessionLabel} completed!`);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  const stop = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRunning(false);

    if (mode === "stopwatch") {
      localStorage.removeItem("runningStart");
      const end = new Date();
      const startTime = new Date(startTimeRef.current);
      const duration = Math.floor(
        (end.getTime() - startTime.getTime()) / 1000
      );
      saveCompletedSession(duration, "Stopwatch");
    }
  };

  const reset = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRunning(false);
    localStorage.removeItem("runningStart");

    if (mode === "stopwatch") {
      setSeconds(0);
    } else {
      setSeconds(customMinutes[mode] * 60);
    }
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

        <h2 className="tracker-title">
          {mode === "stopwatch" ? "Track Your Time" : "Pomodoro Timer"}
        </h2>

        {/* MODE TABS */}
        <div className="controls" style={{ marginBottom: "14px", flexWrap: "wrap" }}>
          <button
            className={mode === "stopwatch" ? "primary-btn" : "secondary-btn"}
            onClick={() => switchMode("stopwatch")}
          >
            Stopwatch
          </button>
          <button
            className={mode === "focus" ? "primary-btn" : "secondary-btn"}
            onClick={() => switchMode("focus")}
          >
            Focus ({customMinutes.focus}m)
          </button>
          <button
            className={mode === "shortBreak" ? "primary-btn" : "secondary-btn"}
            onClick={() => switchMode("shortBreak")}
          >
            Short Break ({customMinutes.shortBreak}m)
          </button>
          <button
            className={mode === "longBreak" ? "primary-btn" : "secondary-btn"}
            onClick={() => switchMode("longBreak")}
          >
            Long Break ({customMinutes.longBreak}m)
          </button>
        </div>

        {/* CUSTOM DURATION INPUT */}
        {mode !== "stopwatch" && (
          <div style={{ marginBottom: "12px", fontSize: "14px" }}>
            <label>
              Set Minutes:{" "}
              <input
                type="number"
                min="1"
                max="120"
                disabled={isRunning}
                value={customMinutes[mode]}
                onChange={handleDurationChange}
                style={{ width: "60px", padding: "4px", textAlign: "center" }}
              />
            </label>
          </div>
        )}

        <div className={`status ${isRunning ? "running" : "stopped"}`}>
          {isRunning
            ? mode === "stopwatch"
              ? "● Tracking Time"
              : "● Session Active"
            : "● Paused / Ready"}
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
              ⏱ {s.label ? `${s.label}: ` : ""}{s.start} — {s.end}
              <span>{formatTime(s.duration)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default TimeTracker;
