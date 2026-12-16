import { useState, useRef, useEffect, useCallback } from "react";

export const DEFAULT_POMODORO_SETTINGS = {
  pomodoro: 25,
  shortBreak: 5,
  longBreak: 15,
  autoStartShortBreaks: false,
  autoStartLongBreaks: false,
  autoStartPomodoros: false,
  longBreakInterval: 4,
};

export const BACKGROUND_GRACE_MS = 5 * 60 * 1000;

export function clampSettingNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(Math.floor(parsed), max);
}

export function loadPomodoroSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem("pomodoroSettings"));
    if (!raw || typeof raw !== "object") return DEFAULT_POMODORO_SETTINGS;

    return {
      pomodoro: clampSettingNumber(raw.pomodoro, 1, 180, DEFAULT_POMODORO_SETTINGS.pomodoro),
      shortBreak: clampSettingNumber(raw.shortBreak, 1, 60, DEFAULT_POMODORO_SETTINGS.shortBreak),
      longBreak: clampSettingNumber(raw.longBreak, 1, 90, DEFAULT_POMODORO_SETTINGS.longBreak),
      autoStartShortBreaks: Boolean(raw.autoStartShortBreaks),
      autoStartLongBreaks: Boolean(raw.autoStartLongBreaks),
      autoStartPomodoros: Boolean(raw.autoStartPomodoros),
      longBreakInterval: clampSettingNumber(
        raw.longBreakInterval,
        1,
        12,
        DEFAULT_POMODORO_SETTINGS.longBreakInterval
      ),
    };
  } catch {
    return DEFAULT_POMODORO_SETTINGS;
  }
}

export function getPhaseDurationSeconds(phase, settings) {
  if (phase === "shortBreak") return settings.shortBreak * 60;
  if (phase === "longBreak") return settings.longBreak * 60;
  return settings.pomodoro * 60;
}

export function formatCountdownMinutes(remainingSeconds) {
  const mins = Math.ceil(Math.max(remainingSeconds, 0) / 60);
  return `${mins} min`;
}

export function formatGraceCountdown(secondsLeft) {
  const clamped = Math.max(secondsLeft, 0);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function getNextPomodoroPhase(
  currentPhase,
  completedCycles,
  longBreakInterval,
  countCurrentFocus = true
) {
  if (currentPhase === "pomodoro") {
    const interval = Math.max(longBreakInterval || 4, 1);
    const totalCycles = countCurrentFocus ? completedCycles + 1 : completedCycles;
    return totalCycles > 0 && totalCycles % interval === 0 ? "longBreak" : "shortBreak";
  }
  return "pomodoro";
}

export function shouldAutoStartPhase(phase, settings) {
  if (phase === "shortBreak") return Boolean(settings.autoStartShortBreaks);
  if (phase === "longBreak") return Boolean(settings.autoStartLongBreaks);
  return Boolean(settings.autoStartPomodoros);
}

export function shouldRecordSession(mode, phase) {
  return mode === "standard" || (mode === "pomodoro" && phase === "pomodoro");
}

export function getPhaseLabel(phase) {
  if (phase === "shortBreak") return "Short Break";
  if (phase === "longBreak") return "Long Break";
  return "Pomodoro";
}

export const POMODORO_RUNTIME_KEY = "pomodoroRuntime";

const VALID_PHASES = new Set(["pomodoro", "shortBreak", "longBreak"]);

export function loadPomodoroRuntime() {
  try {
    const raw = JSON.parse(localStorage.getItem(POMODORO_RUNTIME_KEY));
    if (!raw || typeof raw !== "object") return null;
    const phase = VALID_PHASES.has(raw.phase) ? raw.phase : "pomodoro";
    return {
      phase,
      completedCycles: Math.max(Math.floor(Number(raw.completedCycles) || 0), 0),
      accumulatedSeconds: Math.max(Math.floor(Number(raw.accumulatedSeconds) || 0), 0),
      loggedInPhase: Math.max(Math.floor(Number(raw.loggedInPhase) || 0), 0),
      runningStart: Number.isFinite(Number(raw.runningStart)) && raw.runningStart !== null
        ? Number(raw.runningStart)
        : null,
      backgroundDeadline:
        Number.isFinite(Number(raw.backgroundDeadline)) && raw.backgroundDeadline !== null
          ? Number(raw.backgroundDeadline)
          : null,
      backgroundSourcePhase: VALID_PHASES.has(raw.backgroundSourcePhase)
        ? raw.backgroundSourcePhase
        : null,
    };
  } catch {
    return null;
  }
}

export function reconcilePomodoroRuntime(rawRuntime, settings, now) {
  if (!rawRuntime) {
    return {
      phase: "pomodoro",
      completedCycles: 0,
      accumulatedSeconds: 0,
      displayedSeconds: 0,
      loggedInPhase: 0,
      runningStart: null,
      backgroundDeadline: null,
      backgroundSourcePhase: null,
      shouldRun: false,
      sessionsToAdd: [],
    };
  }

  let phase = rawRuntime.phase;
  let completedCycles = rawRuntime.completedCycles;
  let accumulatedSeconds = rawRuntime.accumulatedSeconds;
  let loggedInPhase = rawRuntime.loggedInPhase;
  let runningStart = rawRuntime.runningStart;
  let backgroundDeadline = rawRuntime.backgroundDeadline;
  let backgroundSourcePhase = rawRuntime.backgroundSourcePhase;
  const sessionsToAdd = [];

  if (runningStart === null) {
    return {
      phase,
      completedCycles,
      accumulatedSeconds,
      displayedSeconds: accumulatedSeconds,
      loggedInPhase,
      runningStart: null,
      backgroundDeadline: null,
      backgroundSourcePhase: null,
      shouldRun: false,
      sessionsToAdd,
    };
  }

  const activePhase = backgroundSourcePhase || phase;
  const targetSeconds = getPhaseDurationSeconds(activePhase, settings);
  const remainingToTarget = Math.max(targetSeconds - accumulatedSeconds, 0);
  const phaseCompletionTime = runningStart + remainingToTarget * 1000;

  if (backgroundDeadline !== null) {
    if (now >= backgroundDeadline && backgroundDeadline < phaseCompletionTime) {
      const elapsedAtDeadline = Math.min(
        accumulatedSeconds + Math.max(Math.floor((backgroundDeadline - runningStart) / 1000), 0),
        targetSeconds
      );
      const unlogged = Math.max(elapsedAtDeadline - loggedInPhase, 0);
      if (unlogged > 0 && shouldRecordSession("pomodoro", activePhase)) {
        sessionsToAdd.push({
          duration: unlogged,
          startMs: backgroundDeadline - unlogged * 1000,
          endMs: backgroundDeadline,
          mode: "pomodoro",
          phase: activePhase,
        });
      }
      return {
        phase,
        completedCycles,
        accumulatedSeconds: 0,
        displayedSeconds: 0,
        loggedInPhase: 0,
        runningStart: null,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
        shouldRun: false,
        sessionsToAdd,
      };
    }

    if (now >= phaseCompletionTime) {
      const unlogged = Math.max(targetSeconds - loggedInPhase, 0);
      if (unlogged > 0 && shouldRecordSession("pomodoro", activePhase)) {
        sessionsToAdd.push({
          duration: unlogged,
          startMs: phaseCompletionTime - unlogged * 1000,
          endMs: phaseCompletionTime,
          mode: "pomodoro",
          phase: activePhase,
        });
      }
      if (activePhase === "pomodoro") {
        completedCycles += 1;
      }
      return {
        phase,
        completedCycles,
        accumulatedSeconds: phase === activePhase ? targetSeconds : 0,
        displayedSeconds: phase === activePhase ? targetSeconds : 0,
        loggedInPhase: phase === activePhase ? targetSeconds : 0,
        runningStart: null,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
        shouldRun: false,
        sessionsToAdd,
      };
    }

    const liveElapsed = Math.min(
      accumulatedSeconds + Math.max(Math.floor((now - runningStart) / 1000), 0),
      targetSeconds
    );
    return {
      phase,
      completedCycles,
      accumulatedSeconds,
      displayedSeconds: liveElapsed,
      loggedInPhase,
      runningStart,
      backgroundDeadline,
      backgroundSourcePhase,
      shouldRun: true,
      sessionsToAdd,
    };
  }

  // Foreground Pomodoro catch-up loop across refresh
  const MAX_CATCHUP_CYCLES = 24;
  for (let step = 0; step < MAX_CATCHUP_CYCLES; step += 1) {
    const currentTarget = getPhaseDurationSeconds(phase, settings);
    const elapsedSinceStart = Math.max(Math.floor((now - runningStart) / 1000), 0);
    const totalElapsed = accumulatedSeconds + elapsedSinceStart;

    if (totalElapsed < currentTarget) {
      return {
        phase,
        completedCycles,
        accumulatedSeconds,
        displayedSeconds: totalElapsed,
        loggedInPhase,
        runningStart,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
        shouldRun: true,
        sessionsToAdd,
      };
    }

    const completionTime = runningStart + Math.max(currentTarget - accumulatedSeconds, 0) * 1000;
    const unlogged = Math.max(currentTarget - loggedInPhase, 0);
    if (unlogged > 0 && shouldRecordSession("pomodoro", phase)) {
      sessionsToAdd.push({
        duration: unlogged,
        startMs: completionTime - unlogged * 1000,
        endMs: completionTime,
        mode: "pomodoro",
        phase,
      });
    }

    if (phase === "pomodoro") {
      completedCycles += 1;
    }

    const nextPhase = getNextPomodoroPhase(
      phase,
      completedCycles,
      settings.longBreakInterval,
      false
    );

    if (!shouldAutoStartPhase(nextPhase, settings)) {
      return {
        phase,
        completedCycles,
        accumulatedSeconds: currentTarget,
        displayedSeconds: currentTarget,
        loggedInPhase: currentTarget,
        runningStart: null,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
        shouldRun: false,
        sessionsToAdd,
      };
    }

    phase = nextPhase;
    accumulatedSeconds = 0;
    loggedInPhase = 0;
    runningStart = completionTime;
  }

  return {
    phase,
    completedCycles,
    accumulatedSeconds: 0,
    displayedSeconds: 0,
    loggedInPhase: 0,
    runningStart: null,
    backgroundDeadline: null,
    backgroundSourcePhase: null,
    shouldRun: false,
    sessionsToAdd,
  };
}

function createUniqueSessionId(existingSessions) {
  const existingIds = new Set(existingSessions.map((s) => s.id));
  let id = Date.now();
  while (existingIds.has(id)) {
    id += 1;
  }
  return id;
}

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

  /* ================= MODE & SETTINGS ================= */
  const [clockMode, setClockMode] = useState(
    () => localStorage.getItem("trackerMode") || "standard"
  );
  const [pomodoroPhase, setPomodoroPhase] = useState("pomodoro");
  const [pomodoroSettings, setPomodoroSettings] = useState(loadPomodoroSettings);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  /* ================= SESSIONS ================= */
  const [sessions, setSessions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("sessions")) || [];
    } catch {
      return [];
    }
  });

  /* ================= STANDARD TIMER STATE ================= */
  const [standardSeconds, setStandardSeconds] = useState(0);
  const [isStandardRunning, setIsStandardRunning] = useState(false);

  const standardTimerRef = useRef(null);
  const standardStartTimeRef = useRef(null);
  const standardAccumulatedRef = useRef(0);

  /* ================= POMODORO TIMER STATE ================= */
  const [pomodoroSeconds, setPomodoroSeconds] = useState(0);
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);
  const [backgroundDeadline, setBackgroundDeadline] = useState(null);
  const [backgroundSourcePhase, setBackgroundSourcePhase] = useState(null);
  const [backgroundSecondsLeft, setBackgroundSecondsLeft] = useState(0);

  const pomodoroTimerRef = useRef(null);
  const pomodoroStartTimeRef = useRef(null);
  const pomodoroAccumulatedRef = useRef(0);
  const pomodoroLoggedInPhaseRef = useRef(0);

  /* ================= POPUPS ================= */
  const [fastForwardTarget, setFastForwardTarget] = useState(null);
  const [leavePomodoroPrompt, setLeavePomodoroPrompt] = useState(null);
  const [standardConflictOpen, setStandardConflictOpen] = useState(false);

  /* ================= LIVE REFS (AVOID STALE CLOSURES) ================= */
  const clockModeRef = useRef(clockMode);
  const pomodoroPhaseRef = useRef(pomodoroPhase);
  const settingsRef = useRef(pomodoroSettings);
  const completedCyclesRef = useRef(completedCycles);
  const isPomodoroRunningRef = useRef(isPomodoroRunning);
  const isStandardRunningRef = useRef(isStandardRunning);
  const backgroundDeadlineRef = useRef(backgroundDeadline);
  const backgroundSourcePhaseRef = useRef(backgroundSourcePhase);

  useEffect(() => {
    clockModeRef.current = clockMode;
    localStorage.setItem("trackerMode", clockMode);
  }, [clockMode]);

  useEffect(() => {
    pomodoroPhaseRef.current = pomodoroPhase;
  }, [pomodoroPhase]);

  useEffect(() => {
    settingsRef.current = pomodoroSettings;
    localStorage.setItem("pomodoroSettings", JSON.stringify(pomodoroSettings));
  }, [pomodoroSettings]);

  useEffect(() => {
    completedCyclesRef.current = completedCycles;
  }, [completedCycles]);

  useEffect(() => {
    isPomodoroRunningRef.current = isPomodoroRunning;
  }, [isPomodoroRunning]);

  useEffect(() => {
    isStandardRunningRef.current = isStandardRunning;
  }, [isStandardRunning]);

  useEffect(() => {
    backgroundDeadlineRef.current = backgroundDeadline;
  }, [backgroundDeadline]);

  useEffect(() => {
    backgroundSourcePhaseRef.current = backgroundSourcePhase;
  }, [backgroundSourcePhase]);

  /* ================= SAVE SESSIONS ================= */
  useEffect(() => {
    localStorage.setItem("sessions", JSON.stringify(sessions));
  }, [sessions]);

  /* ================= RECORD SESSION HELPER ================= */
  const recordSession = useCallback((duration, startMs, endMs, mode, phase) => {
    if (!shouldRecordSession(mode, phase) || duration <= 0) return;

    const startTime = new Date(startMs);
    const endTime = new Date(endMs);

    setSessions((prev) => [
      {
        id: createUniqueSessionId(prev),
        duration,
        mode,
        phase,
        start: startTime.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        end: endTime.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
      ...prev,
    ]);
  }, []);

  /* ================= STANDARD TIMER ACTIONS ================= */
  const startStandardConfirmed = useCallback(() => {
    if (standardTimerRef.current) return;

    const now = Date.now();
    standardStartTimeRef.current = now;
    localStorage.setItem("runningStart", String(now));
    localStorage.setItem("runningAccumulated", String(standardAccumulatedRef.current));

    setIsStandardRunning(true);
    isStandardRunningRef.current = true;

    standardTimerRef.current = setInterval(() => {
      const elapsed =
        standardAccumulatedRef.current +
        Math.floor((Date.now() - standardStartTimeRef.current) / 1000);
      setStandardSeconds(elapsed);
    }, 1000);
  }, []);

  const startStandard = () => {
    if (isPomodoroRunningRef.current) {
      setStandardConflictOpen(true);
      return;
    }
    startStandardConfirmed();
  };

  const stopStandard = useCallback(() => {
    clearInterval(standardTimerRef.current);
    standardTimerRef.current = null;
    setIsStandardRunning(false);
    isStandardRunningRef.current = false;

    localStorage.removeItem("runningStart");

    if (!standardStartTimeRef.current) return;

    const now = Date.now();
    const segmentDuration = Math.floor((now - standardStartTimeRef.current) / 1000);
    standardAccumulatedRef.current += segmentDuration;
    setStandardSeconds(standardAccumulatedRef.current);
    localStorage.setItem("runningAccumulated", String(standardAccumulatedRef.current));

    recordSession(segmentDuration, standardStartTimeRef.current, now, "standard", null);
    standardStartTimeRef.current = null;
  }, [recordSession]);

  const resetStandard = () => {
    clearInterval(standardTimerRef.current);
    standardTimerRef.current = null;
    standardStartTimeRef.current = null;
    standardAccumulatedRef.current = 0;
    setStandardSeconds(0);
    setIsStandardRunning(false);
    isStandardRunningRef.current = false;
    localStorage.removeItem("runningStart");
    localStorage.removeItem("runningAccumulated");
  };

  /* ================= LOAD SAVED STANDARD TIMER ================= */
  useEffect(() => {
    const savedStart = localStorage.getItem("runningStart");
    const savedAccumulated = Number(localStorage.getItem("runningAccumulated")) || 0;

    if (savedStart) {
      const diff = savedAccumulated + Math.floor((Date.now() - Number(savedStart)) / 1000);
      standardAccumulatedRef.current = savedAccumulated;
      setStandardSeconds(diff);
      startStandardConfirmed();
    } else if (savedAccumulated > 0) {
      standardAccumulatedRef.current = savedAccumulated;
      setStandardSeconds(savedAccumulated);
    }
  }, [startStandardConfirmed]);

  /* ================= CLEANUP ON UNMOUNT ================= */
  useEffect(() => {
    return () => {
      clearInterval(standardTimerRef.current);
      clearInterval(pomodoroTimerRef.current);
    };
  }, []);

  /* ================= PERSIST POMODORO RUNTIME ================= */
  const syncPomodoroRuntime = useCallback((overrides = {}) => {
    const payload = {
      phase: overrides.phase !== undefined ? overrides.phase : pomodoroPhaseRef.current,
      completedCycles:
        overrides.completedCycles !== undefined
          ? overrides.completedCycles
          : completedCyclesRef.current,
      accumulatedSeconds:
        overrides.accumulatedSeconds !== undefined
          ? overrides.accumulatedSeconds
          : pomodoroAccumulatedRef.current,
      loggedInPhase:
        overrides.loggedInPhase !== undefined
          ? overrides.loggedInPhase
          : pomodoroLoggedInPhaseRef.current,
      runningStart:
        overrides.runningStart !== undefined
          ? overrides.runningStart
          : pomodoroStartTimeRef.current,
      backgroundDeadline:
        overrides.backgroundDeadline !== undefined
          ? overrides.backgroundDeadline
          : backgroundDeadlineRef.current,
      backgroundSourcePhase:
        overrides.backgroundSourcePhase !== undefined
          ? overrides.backgroundSourcePhase
          : backgroundSourcePhaseRef.current,
    };
    localStorage.setItem(POMODORO_RUNTIME_KEY, JSON.stringify(payload));
  }, []);

  /* ================= CLEAR BACKGROUND GRACE WHEN USER RETURNS ================= */
  const clearBackgroundGrace = useCallback(() => {
    setBackgroundDeadline(null);
    setBackgroundSourcePhase(null);
    setBackgroundSecondsLeft(0);
    backgroundDeadlineRef.current = null;
    backgroundSourcePhaseRef.current = null;
  }, []);

  useEffect(() => {
    if (
      isPomodoroRunning &&
      backgroundDeadline !== null &&
      clockMode === "pomodoro" &&
      pomodoroPhase === backgroundSourcePhase
    ) {
      clearBackgroundGrace();
      syncPomodoroRuntime({ backgroundDeadline: null, backgroundSourcePhase: null });
    }
  }, [
    clockMode,
    pomodoroPhase,
    isPomodoroRunning,
    backgroundDeadline,
    backgroundSourcePhase,
    clearBackgroundGrace,
    syncPomodoroRuntime,
  ]);

  /* ================= POMODORO TIMER ACTIONS ================= */
  const resetPomodoroCounters = useCallback(() => {
    pomodoroStartTimeRef.current = null;
    pomodoroAccumulatedRef.current = 0;
    pomodoroLoggedInPhaseRef.current = 0;
    setPomodoroSeconds(0);
  }, []);

  const stopPomodoro = useCallback(
    (shouldReset = false) => {
      clearInterval(pomodoroTimerRef.current);
      pomodoroTimerRef.current = null;
      setIsPomodoroRunning(false);
      isPomodoroRunningRef.current = false;

      const activePhase = backgroundSourcePhaseRef.current || pomodoroPhaseRef.current;
      const targetSeconds = getPhaseDurationSeconds(activePhase, settingsRef.current);

      if (pomodoroStartTimeRef.current) {
        const now = Date.now();
        const segmentElapsed = Math.floor((now - pomodoroStartTimeRef.current) / 1000);
        const totalInPhase = Math.min(
          pomodoroAccumulatedRef.current + segmentElapsed,
          targetSeconds
        );
        const unlogged = Math.max(totalInPhase - pomodoroLoggedInPhaseRef.current, 0);

        if (unlogged > 0) {
          recordSession(unlogged, now - unlogged * 1000, now, "pomodoro", activePhase);
          pomodoroLoggedInPhaseRef.current += unlogged;
        }

        pomodoroAccumulatedRef.current = totalInPhase;
        setPomodoroSeconds(totalInPhase);
        pomodoroStartTimeRef.current = null;
      }

      clearBackgroundGrace();

      if (shouldReset) {
        resetPomodoroCounters();
      }

      syncPomodoroRuntime({
        runningStart: null,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
      });
    },
    [clearBackgroundGrace, recordSession, resetPomodoroCounters, syncPomodoroRuntime]
  );

  const startPomodoro = useCallback(
    (overridePhase = null, options = {}) => {
      if (pomodoroTimerRef.current) return;

      const { restoredStartMs = null, preserveBackground = false } = options;
      const activePhase = overridePhase || pomodoroPhaseRef.current;
      const targetSeconds = getPhaseDurationSeconds(activePhase, settingsRef.current);

      if (pomodoroAccumulatedRef.current >= targetSeconds) {
        resetPomodoroCounters();
      }

      const startMs = restoredStartMs !== null ? restoredStartMs : Date.now();
      pomodoroStartTimeRef.current = startMs;
      setIsPomodoroRunning(true);
      isPomodoroRunningRef.current = true;
      if (!preserveBackground) {
        clearBackgroundGrace();
      }

      syncPomodoroRuntime({ runningStart: startMs });

      pomodoroTimerRef.current = setInterval(() => {
        const currentNow = Date.now();
        const deadline = backgroundDeadlineRef.current;
        const runningPhase = backgroundSourcePhaseRef.current || pomodoroPhaseRef.current;

        if (deadline !== null && currentNow >= deadline) {
          stopPomodoro(true);
          return;
        }

        const currentTarget = getPhaseDurationSeconds(runningPhase, settingsRef.current);
        const segmentElapsed = Math.floor((currentNow - pomodoroStartTimeRef.current) / 1000);
        const nextSeconds = pomodoroAccumulatedRef.current + segmentElapsed;

        if (nextSeconds >= currentTarget) {
          clearInterval(pomodoroTimerRef.current);
          pomodoroTimerRef.current = null;
          setIsPomodoroRunning(false);
          isPomodoroRunningRef.current = false;

          const wasInBackground = deadline !== null;
          clearBackgroundGrace();

          const unlogged = Math.max(currentTarget - pomodoroLoggedInPhaseRef.current, 0);
          if (unlogged > 0) {
            recordSession(
              unlogged,
              currentNow - unlogged * 1000,
              currentNow,
              "pomodoro",
              runningPhase
            );
            pomodoroLoggedInPhaseRef.current += unlogged;
          }

          pomodoroStartTimeRef.current = null;
          pomodoroAccumulatedRef.current = currentTarget;
          setPomodoroSeconds(currentTarget);

          if (runningPhase === "pomodoro") {
            const nextCycles = completedCyclesRef.current + 1;
            setCompletedCycles(nextCycles);
            completedCyclesRef.current = nextCycles;
          }

          if (!wasInBackground) {
            const nextPhase = getNextPomodoroPhase(
              runningPhase,
              completedCyclesRef.current,
              settingsRef.current.longBreakInterval,
              false
            );
            if (shouldAutoStartPhase(nextPhase, settingsRef.current)) {
              setPomodoroPhase(nextPhase);
              pomodoroPhaseRef.current = nextPhase;
              resetPomodoroCounters();
              startPomodoro(nextPhase);
              return;
            }
          }

          syncPomodoroRuntime({
            runningStart: null,
            backgroundDeadline: null,
            backgroundSourcePhase: null,
          });
          return;
        }

        setPomodoroSeconds(nextSeconds);

        if (deadline !== null) {
          setBackgroundSecondsLeft(Math.max(Math.ceil((deadline - currentNow) / 1000), 0));
        }
      }, 1000);
    },
    [clearBackgroundGrace, recordSession, resetPomodoroCounters, stopPomodoro, syncPomodoroRuntime]
  );

  const resetPomodoro = () => {
    clearInterval(pomodoroTimerRef.current);
    pomodoroTimerRef.current = null;
    setIsPomodoroRunning(false);
    isPomodoroRunningRef.current = false;
    clearBackgroundGrace();
    resetPomodoroCounters();
    syncPomodoroRuntime({
      runningStart: null,
      accumulatedSeconds: 0,
      loggedInPhase: 0,
      backgroundDeadline: null,
      backgroundSourcePhase: null,
    });
  };

  /* ================= LOAD SAVED POMODORO TIMER ON REFRESH ================= */
  useEffect(() => {
    const rawRuntime = loadPomodoroRuntime();
    if (!rawRuntime) return;

    const now = Date.now();
    const reconciled = reconcilePomodoroRuntime(rawRuntime, settingsRef.current, now);

    reconciled.sessionsToAdd.forEach((s) => {
      recordSession(s.duration, s.startMs, s.endMs, s.mode, s.phase);
    });

    setPomodoroPhase(reconciled.phase);
    pomodoroPhaseRef.current = reconciled.phase;
    setCompletedCycles(reconciled.completedCycles);
    completedCyclesRef.current = reconciled.completedCycles;
    pomodoroAccumulatedRef.current = reconciled.accumulatedSeconds;
    pomodoroLoggedInPhaseRef.current = reconciled.loggedInPhase;
    setPomodoroSeconds(reconciled.displayedSeconds);

    if (reconciled.backgroundDeadline !== null) {
      setBackgroundDeadline(reconciled.backgroundDeadline);
      backgroundDeadlineRef.current = reconciled.backgroundDeadline;
      setBackgroundSourcePhase(reconciled.backgroundSourcePhase);
      backgroundSourcePhaseRef.current = reconciled.backgroundSourcePhase;
      setBackgroundSecondsLeft(
        Math.max(Math.ceil((reconciled.backgroundDeadline - now) / 1000), 0)
      );
    }

    syncPomodoroRuntime({
      phase: reconciled.phase,
      completedCycles: reconciled.completedCycles,
      accumulatedSeconds: reconciled.accumulatedSeconds,
      loggedInPhase: reconciled.loggedInPhase,
      runningStart: reconciled.runningStart,
      backgroundDeadline: reconciled.backgroundDeadline,
      backgroundSourcePhase: reconciled.backgroundSourcePhase,
    });

    if (reconciled.shouldRun && reconciled.runningStart !== null) {
      startPomodoro(reconciled.backgroundSourcePhase || reconciled.phase, {
        restoredStartMs: reconciled.runningStart,
        preserveBackground: reconciled.backgroundDeadline !== null,
      });
    }
  }, [recordSession, startPomodoro, syncPomodoroRuntime]);

  /* ================= MODE & PHASE NAVIGATION WITH POPUP ================= */
  const handleModeSwitch = (targetMode) => {
    if (targetMode === clockMode) return;

    if (clockMode === "pomodoro" && isPomodoroRunningRef.current) {
      setLeavePomodoroPrompt({ type: "mode", targetMode });
      return;
    }

    setClockMode(targetMode);
  };

  const handlePhaseTabClick = (targetPhase) => {
    if (targetPhase === pomodoroPhase) return;

    if (isPomodoroRunningRef.current) {
      if (backgroundSourcePhaseRef.current === targetPhase) {
        setPomodoroPhase(targetPhase);
        pomodoroPhaseRef.current = targetPhase;
        clearBackgroundGrace();
        return;
      }

      setLeavePomodoroPrompt({ type: "phase", targetPhase });
      return;
    }

    resetPomodoroCounters();
    setPomodoroPhase(targetPhase);
    pomodoroPhaseRef.current = targetPhase;
    syncPomodoroRuntime({
      phase: targetPhase,
      accumulatedSeconds: 0,
      loggedInPhase: 0,
      runningStart: null,
    });
  };

  const handleLeavePomodoroStop = () => {
    const prompt = leavePomodoroPrompt;
    setLeavePomodoroPrompt(null);
    stopPomodoro(true);

    if (prompt?.type === "mode") {
      setClockMode(prompt.targetMode);
    } else if (prompt?.type === "phase" && prompt.targetPhase) {
      setPomodoroPhase(prompt.targetPhase);
      pomodoroPhaseRef.current = prompt.targetPhase;
      syncPomodoroRuntime({ phase: prompt.targetPhase });
    }
  };

  const handleLeavePomodoroBackground = () => {
    const prompt = leavePomodoroPrompt;
    setLeavePomodoroPrompt(null);

    if (backgroundDeadlineRef.current === null) {
      const deadline = Date.now() + BACKGROUND_GRACE_MS;
      const source = pomodoroPhaseRef.current;
      setBackgroundDeadline(deadline);
      setBackgroundSourcePhase(source);
      setBackgroundSecondsLeft(Math.ceil(BACKGROUND_GRACE_MS / 1000));
      backgroundDeadlineRef.current = deadline;
      backgroundSourcePhaseRef.current = source;
    }

    if (prompt?.type === "mode") {
      setClockMode(prompt.targetMode);
      syncPomodoroRuntime();
    } else if (prompt?.type === "phase" && prompt.targetPhase) {
      setPomodoroPhase(prompt.targetPhase);
      pomodoroPhaseRef.current = prompt.targetPhase;
      syncPomodoroRuntime({ phase: prompt.targetPhase });
    }
  };

  const handleStopPomodoroAndStartStandard = () => {
    setStandardConflictOpen(false);
    stopPomodoro(true);
    startStandardConfirmed();
  };

  /* ================= FAST-FORWARD FLOW ================= */
  const handleFastForwardClick = () => {
    const nextPhase = getNextPomodoroPhase(
      pomodoroPhase,
      completedCycles,
      pomodoroSettings.longBreakInterval,
      true
    );
    setFastForwardTarget(nextPhase);
  };

  const confirmFastForward = () => {
    const targetPhase = fastForwardTarget;
    setFastForwardTarget(null);
    if (!targetPhase) return;

    const leavingPhase = pomodoroPhaseRef.current;
    stopPomodoro(false);

    if (leavingPhase === "pomodoro") {
      const nextCycles = completedCyclesRef.current + 1;
      setCompletedCycles(nextCycles);
      completedCyclesRef.current = nextCycles;
    }

    resetPomodoroCounters();
    setPomodoroPhase(targetPhase);
    pomodoroPhaseRef.current = targetPhase;

    if (shouldAutoStartPhase(targetPhase, settingsRef.current)) {
      startPomodoro(targetPhase);
    } else {
      syncPomodoroRuntime({
        phase: targetPhase,
        accumulatedSeconds: 0,
        loggedInPhase: 0,
        runningStart: null,
      });
    }
  };

  /* ================= SETTINGS HANDLERS ================= */
  const updateNumericSetting = (key, rawValue, min, max) => {
    const fallback = DEFAULT_POMODORO_SETTINGS[key];
    const nextValue = rawValue === "" ? min : clampSettingNumber(rawValue, min, max, fallback);
    setPomodoroSettings((prev) => ({
      ...prev,
      [key]: nextValue,
    }));
  };

  const toggleBooleanSetting = (key) => {
    setPomodoroSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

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

  /* ================= DISPLAYED VALUES ================= */
  const isViewingBackgroundOtherTab =
    clockMode === "pomodoro" &&
    isPomodoroRunning &&
    backgroundSourcePhase !== null &&
    backgroundSourcePhase !== pomodoroPhase;

  const displayedSeconds =
    clockMode === "standard"
      ? standardSeconds
      : isViewingBackgroundOtherTab
        ? 0
        : pomodoroSeconds;

  const displayedRunning =
    clockMode === "standard"
      ? isStandardRunning
      : isViewingBackgroundOtherTab
        ? false
        : isPomodoroRunning;

  const activeTargetSeconds = getPhaseDurationSeconds(pomodoroPhase, pomodoroSettings);
  const remainingPomodoroSeconds = Math.max(activeTargetSeconds - displayedSeconds, 0);

  /* ================= DAILY TOTAL ================= */
  const totalToday = sessions.reduce((acc, s) => acc + s.duration, 0);

  /* ================= CLOCK ANGLES ================= */
  const secondAngle = (displayedSeconds % 60) * 6;
  const minuteAngle = ((displayedSeconds / 60) % 60) * 6;
  const hourAngle = ((displayedSeconds / 3600) % 12) * 30;

  /* ================= UI ================= */
  return (
    <div className="tracker-container">
      {/* MAIN CARD */}
      <div className="tracker-card">
        <div className="tracker-header-row">
          <div className="mode-switcher" role="tablist" aria-label="Clock Mode">
            <button
              type="button"
              role="tab"
              aria-selected={clockMode === "standard"}
              className={`mode-btn ${clockMode === "standard" ? "active" : ""}`}
              onClick={() => handleModeSwitch("standard")}
            >
              Standard
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={clockMode === "pomodoro"}
              className={`mode-btn ${clockMode === "pomodoro" ? "active" : ""}`}
              onClick={() => handleModeSwitch("pomodoro")}
            >
              Pomodoro
            </button>
          </div>

          <button
            type="button"
            className={`settings-icon-btn ${showSettings ? "active" : ""}`}
            aria-label="Timer settings"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((prev) => !prev)}
            title="Pomodoro Settings"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>

        <h3 className="greeting">
          {getGreeting()}, {userName} 👋
        </h3>

        <h2 className="tracker-title">
          {clockMode === "pomodoro" ? "Pomodoro Timer" : "Track Your Time"}
        </h2>

        {/* POMODORO PHASE TABS */}
        {clockMode === "pomodoro" && (
          <div className="pomodoro-tabs" role="tablist" aria-label="Pomodoro Phases">
            <button
              type="button"
              role="tab"
              aria-selected={pomodoroPhase === "pomodoro"}
              className={`pomodoro-tab ${pomodoroPhase === "pomodoro" ? "active" : ""}`}
              onClick={() => handlePhaseTabClick("pomodoro")}
            >
              Pomodoro
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pomodoroPhase === "shortBreak"}
              className={`pomodoro-tab ${pomodoroPhase === "shortBreak" ? "active" : ""}`}
              onClick={() => handlePhaseTabClick("shortBreak")}
            >
              Short Break
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pomodoroPhase === "longBreak"}
              className={`pomodoro-tab ${pomodoroPhase === "longBreak" ? "active" : ""}`}
              onClick={() => handlePhaseTabClick("longBreak")}
            >
              Long Break
            </button>
          </div>
        )}

        {/* BACKGROUND RUNNING NOTICE */}
        {isPomodoroRunning && backgroundDeadline !== null && (
          <div className="background-timer-banner" role="status">
            <span>
              ⏳ {getPhaseLabel(backgroundSourcePhase)} running in background (auto-stops in{" "}
              {formatGraceCountdown(backgroundSecondsLeft)})
            </span>
            <div className="background-banner-actions">
              <button
                type="button"
                className="banner-link-btn"
                onClick={() => {
                  setClockMode("pomodoro");
                  if (backgroundSourcePhase) {
                    setPomodoroPhase(backgroundSourcePhase);
                    pomodoroPhaseRef.current = backgroundSourcePhase;
                  }
                  clearBackgroundGrace();
                }}
              >
                Return
              </button>
              <button
                type="button"
                className="banner-link-btn danger"
                onClick={() => stopPomodoro(true)}
              >
                Stop
              </button>
            </div>
          </div>
        )}

        <div className={`status ${displayedRunning ? "running" : "stopped"}`}>
          {displayedRunning
            ? clockMode === "pomodoro"
              ? `● ${getPhaseLabel(pomodoroPhase)} Active`
              : "● Tracking Time"
            : "● Stopped"}
        </div>

        {/* ANALOG CLOCK */}
        <svg width="220" height="220" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="white" stroke="#296374" strokeWidth="8" />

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
        </svg>

        {/* PRIMARY DIGITAL CLOCK (COUNTS UP FROM 0) */}
        <h1 className="time-display" data-testid="elapsed-clock">
          {formatTime(displayedSeconds)}
        </h1>

        {/* SECONDARY DIGITAL CLOCK IN POMODORO MODE (COUNTS DOWN IN MINUTES) */}
        {clockMode === "pomodoro" && (
          <div className="countdown-display" data-testid="countdown-clock">
            {formatCountdownMinutes(remainingPomodoroSeconds)}
          </div>
        )}

        {/* CONTROLS */}
        <div className="controls">
          {clockMode === "standard" ? (
            <>
              {!isStandardRunning ? (
                <button type="button" className="primary-btn" onClick={startStandard}>
                  ▶ Start
                </button>
              ) : (
                <button type="button" className="primary-btn" onClick={stopStandard}>
                  ⏸ Pause
                </button>
              )}

              <button type="button" className="secondary-btn" onClick={resetStandard}>
                Reset
              </button>
            </>
          ) : (
            <>
              {!displayedRunning ? (
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    if (isPomodoroRunningRef.current && backgroundSourcePhaseRef.current) {
                      stopPomodoro(true);
                    }
                    startPomodoro();
                  }}
                >
                  ▶ Start
                </button>
              ) : (
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => stopPomodoro(false)}
                >
                  ⏸ Pause
                </button>
              )}

              <button type="button" className="secondary-btn" onClick={resetPomodoro}>
                Reset
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={handleFastForwardClick}
              >
                ⏭ Fast Forward
              </button>
            </>
          )}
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
              {s.mode === "pomodoro" ? "🍅 " : "⏱ "}
              {s.start} — {s.end}
              <span>{formatTime(s.duration)}</span>
            </div>
          ))
        )}
      </div>

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div
          className="tracker-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Pomodoro Timer Settings"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="pomodoro-settings-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="settings-modal-header">
              <span className="settings-modal-title">SETTING</span>
              <button
                type="button"
                className="settings-close-btn"
                aria-label="Close settings"
                onClick={() => setShowSettings(false)}
              >
                ✕
              </button>
            </div>

            <div className="settings-modal-body">
              <div className="settings-section-title">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>TIMER</span>
              </div>

              <div className="settings-group-label">Time (minutes)</div>
              <div className="settings-time-grid">
                <label className="settings-field">
                  <span>Pomodoro</span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={pomodoroSettings.pomodoro}
                    onChange={(e) => updateNumericSetting("pomodoro", e.target.value, 1, 180)}
                  />
                </label>

                <label className="settings-field">
                  <span>Short Break</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={pomodoroSettings.shortBreak}
                    onChange={(e) => updateNumericSetting("shortBreak", e.target.value, 1, 60)}
                  />
                </label>

                <label className="settings-field">
                  <span>Long Break</span>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={pomodoroSettings.longBreak}
                    onChange={(e) => updateNumericSetting("longBreak", e.target.value, 1, 90)}
                  />
                </label>
              </div>

              <div className="settings-toggle-row">
                <span>Auto Start Short Breaks</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pomodoroSettings.autoStartShortBreaks}
                  aria-label="Auto Start Short Breaks"
                  className={`toggle-switch ${pomodoroSettings.autoStartShortBreaks ? "on" : ""}`}
                  onClick={() => toggleBooleanSetting("autoStartShortBreaks")}
                >
                  <span className="toggle-knob" />
                </button>
              </div>

              <div className="settings-toggle-row">
                <span>Auto Start Long Breaks</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pomodoroSettings.autoStartLongBreaks}
                  aria-label="Auto Start Long Breaks"
                  className={`toggle-switch ${pomodoroSettings.autoStartLongBreaks ? "on" : ""}`}
                  onClick={() => toggleBooleanSetting("autoStartLongBreaks")}
                >
                  <span className="toggle-knob" />
                </button>
              </div>

              <div className="settings-toggle-row">
                <span>Auto Start Pomodoros</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pomodoroSettings.autoStartPomodoros}
                  aria-label="Auto Start Pomodoros"
                  className={`toggle-switch ${pomodoroSettings.autoStartPomodoros ? "on" : ""}`}
                  onClick={() => toggleBooleanSetting("autoStartPomodoros")}
                >
                  <span className="toggle-knob" />
                </button>
              </div>

              <div className="settings-toggle-row">
                <label htmlFor="long-break-interval">Long Break interval</label>
                <input
                  id="long-break-interval"
                  className="interval-input"
                  type="number"
                  min={1}
                  max={12}
                  value={pomodoroSettings.longBreakInterval}
                  onChange={(e) =>
                    updateNumericSetting("longBreakInterval", e.target.value, 1, 12)
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FAST-FORWARD CONFIRMATION MODAL */}
      {fastForwardTarget && (
        <div className="tracker-modal-overlay" role="dialog" aria-modal="true" aria-label="Fast Forward Confirmation">
          <div className="tracker-modal-card">
            <h4>Fast Forward</h4>
            <p>
              Would you like to fast-forward to{" "}
              <strong>{getPhaseLabel(fastForwardTarget)}</strong>?
            </p>
            <div className="modal-actions">
              <button type="button" onClick={confirmFastForward}>
                Yes, Fast Forward
              </button>
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setFastForwardTarget(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEAVING RUNNING POMODORO POPUP */}
      {leavePomodoroPrompt && (
        <div className="tracker-modal-overlay" role="dialog" aria-modal="true" aria-label="Pomodoro Timer Running">
          <div className="tracker-modal-card">
            <h4>Pomodoro Timer Running</h4>
            <p>
              Your {getPhaseLabel(pomodoroPhase)} timer is still running. Would you like to
              stop it now or continue in the background for 5 minutes (it will stop
              automatically unless you return to this Pomodoro phase)?
            </p>
            <div className="modal-actions stacked">
              <button type="button" onClick={handleLeavePomodoroStop}>
                Stop Pomodoro
              </button>
              <button
                type="button"
                className="modal-secondary-btn"
                onClick={handleLeavePomodoroBackground}
              >
                Continue in Background (5 min)
              </button>
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setLeavePomodoroPrompt(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STANDARD TIMER CONFLICT POPUP */}
      {standardConflictOpen && (
        <div className="tracker-modal-overlay" role="dialog" aria-modal="true" aria-label="Stop Pomodoro Timer">
          <div className="tracker-modal-card">
            <h4>Pomodoro Timer Active</h4>
            <p>
              A Pomodoro timer is currently running in the background. Please stop the
              Pomodoro timer before starting a timer in Standard mode.
            </p>
            <div className="modal-actions">
              <button type="button" onClick={handleStopPomodoroAndStartStandard}>
                Stop Pomodoro &amp; Start
              </button>
              <button
                type="button"
                className="modal-cancel-btn"
                onClick={() => setStandardConflictOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TimeTracker;
