import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import TimeTracker, {
  formatCountdownMinutes,
  getNextPomodoroPhase,
  shouldAutoStartPhase,
  shouldRecordSession,
  reconcilePomodoroRuntime,
  DEFAULT_POMODORO_SETTINGS,
  POMODORO_RUNTIME_KEY,
} from "./TimeTracker";

describe("TimeTracker & Pomodoro Mode", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("user", JSON.stringify({ name: "Alex" }));
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  });

  afterEach(() => {
    cleanup();
    jest.clearAllTimers();
    jest.useRealTimers();
    localStorage.clear();
  });

  test("pure helpers compute countdown minutes, long break cycles, auto-start, and session recording", () => {
    expect(formatCountdownMinutes(1500)).toBe("25 min");
    expect(formatCountdownMinutes(1499)).toBe("25 min");
    expect(formatCountdownMinutes(1440)).toBe("24 min");
    expect(formatCountdownMinutes(1)).toBe("1 min");
    expect(formatCountdownMinutes(0)).toBe("0 min");

    expect(getNextPomodoroPhase("pomodoro", 0, 4, true)).toBe("shortBreak");
    expect(getNextPomodoroPhase("pomodoro", 2, 4, true)).toBe("shortBreak");
    expect(getNextPomodoroPhase("pomodoro", 3, 4, true)).toBe("longBreak");
    expect(getNextPomodoroPhase("shortBreak", 1, 4, true)).toBe("pomodoro");

    expect(
      shouldAutoStartPhase("shortBreak", {
        ...DEFAULT_POMODORO_SETTINGS,
        autoStartShortBreaks: true,
        autoStartLongBreaks: false,
      })
    ).toBe(true);
    expect(
      shouldAutoStartPhase("longBreak", {
        ...DEFAULT_POMODORO_SETTINGS,
        autoStartShortBreaks: true,
        autoStartLongBreaks: false,
      })
    ).toBe(false);

    expect(shouldRecordSession("standard", null)).toBe(true);
    expect(shouldRecordSession("pomodoro", "pomodoro")).toBe(true);
    expect(shouldRecordSession("pomodoro", "shortBreak")).toBe(false);
    expect(shouldRecordSession("pomodoro", "longBreak")).toBe(false);
  });

  test("reconcilePomodoroRuntime handles auto-started catch-up across refresh", () => {
    const startMs = Date.now();
    const settings = {
      ...DEFAULT_POMODORO_SETTINGS,
      pomodoro: 1,
      shortBreak: 1,
      autoStartShortBreaks: true,
      autoStartPomodoros: false,
    };

    const reconciled = reconcilePomodoroRuntime(
      {
        phase: "pomodoro",
        completedCycles: 0,
        accumulatedSeconds: 0,
        loggedInPhase: 0,
        runningStart: startMs,
        backgroundDeadline: null,
        backgroundSourcePhase: null,
      },
      settings,
      startMs + 80 * 1000
    );

    expect(reconciled.phase).toBe("shortBreak");
    expect(reconciled.completedCycles).toBe(1);
    expect(reconciled.displayedSeconds).toBe(20);
    expect(reconciled.shouldRun).toBe(true);
    expect(reconciled.sessionsToAdd).toHaveLength(1);
    expect(reconciled.sessionsToAdd[0].duration).toBe(60);
  });

  test("switches to Pomodoro mode, opens settings with separate break toggles, and updates countdown", () => {
    render(<TimeTracker />);

    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));

    expect(screen.getByRole("tab", { name: "Short Break" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Long Break" })).toBeInTheDocument();
    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 00 : 00");
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("25 min");
    expect(screen.getByRole("button", { name: /Fast Forward/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Timer settings" }));

    const settingsDialog = screen.getByRole("dialog", { name: "Pomodoro Timer Settings" });
    expect(settingsDialog).toHaveTextContent("SETTING");
    expect(settingsDialog).toHaveTextContent("TIMER");

    const shortBreakSwitch = screen.getByRole("switch", { name: "Auto Start Short Breaks" });
    const longBreakSwitch = screen.getByRole("switch", { name: "Auto Start Long Breaks" });
    const pomodoroSwitch = screen.getByRole("switch", { name: "Auto Start Pomodoros" });

    expect(shortBreakSwitch).toHaveAttribute("aria-checked", "false");
    expect(longBreakSwitch).toHaveAttribute("aria-checked", "false");
    expect(pomodoroSwitch).toHaveAttribute("aria-checked", "false");

    fireEvent.click(shortBreakSwitch);
    expect(shortBreakSwitch).toHaveAttribute("aria-checked", "true");
    expect(longBreakSwitch).toHaveAttribute("aria-checked", "false");

    const pomodoroInput = screen.getByLabelText("Pomodoro");
    fireEvent.change(pomodoroInput, { target: { value: "10" } });
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("10 min");

    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    expect(
      screen.queryByRole("dialog", { name: "Pomodoro Timer Settings" })
    ).not.toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem("pomodoroSettings"));
    expect(saved.pomodoro).toBe(10);
    expect(saved.autoStartShortBreaks).toBe(true);
    expect(saved.autoStartLongBreaks).toBe(false);
  });

  test("stops both clocks when elapsed hits target and bottom countdown hits 0, recording focus session only", () => {
    localStorage.setItem(
      "pomodoroSettings",
      JSON.stringify({ ...DEFAULT_POMODORO_SETTINGS, pomodoro: 1, shortBreak: 1 })
    );

    render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 01 : 00");
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("0 min");
    expect(screen.getByText(/● Stopped/i)).toBeInTheDocument();

    const storedSessions = JSON.parse(localStorage.getItem("sessions"));
    expect(storedSessions).toHaveLength(1);
    expect(storedSessions[0].duration).toBe(60);

    fireEvent.click(screen.getByRole("tab", { name: "Short Break" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    const sessionsAfterBreak = JSON.parse(localStorage.getItem("sessions"));
    expect(sessionsAfterBreak).toHaveLength(1);
  });

  test("fast-forward prompts for Short Break until long break interval is reached, counting fast-forwards toward interval", () => {
    localStorage.setItem(
      "pomodoroSettings",
      JSON.stringify({ ...DEFAULT_POMODORO_SETTINGS, longBreakInterval: 2 })
    );

    render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));

    fireEvent.click(screen.getByRole("button", { name: /Fast Forward/i }));
    expect(screen.getByRole("dialog", { name: "Fast Forward Confirmation" })).toHaveTextContent(
      /Short Break/i
    );
    fireEvent.click(screen.getByRole("button", { name: /Yes, Fast Forward/i }));

    expect(screen.getByRole("tab", { name: "Short Break" })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    fireEvent.click(screen.getByRole("button", { name: /Fast Forward/i }));
    expect(screen.getByRole("dialog", { name: "Fast Forward Confirmation" })).toHaveTextContent(
      /Pomodoro/i
    );
    fireEvent.click(screen.getByRole("button", { name: /Yes, Fast Forward/i }));

    fireEvent.click(screen.getByRole("button", { name: /Fast Forward/i }));
    expect(screen.getByRole("dialog", { name: "Fast Forward Confirmation" })).toHaveTextContent(
      /Long Break/i
    );
  });

  test("leaving running Pomodoro prompts to stop or continue in background for 5 minutes and stops after 5 min unless returned", () => {
    render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(10 * 1000);
    });

    fireEvent.click(screen.getByRole("tab", { name: "Standard" }));
    expect(screen.getByRole("dialog", { name: "Pomodoro Timer Running" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Continue in Background/i }));
    expect(screen.getByRole("tab", { name: "Standard" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("status")).toHaveTextContent(/running in background/i);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    expect(screen.getByRole("dialog", { name: "Stop Pomodoro Timer" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    act(() => {
      jest.advanceTimersByTime(5 * 60 * 1000);
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("returning to Pomodoro phase within 5 minutes keeps it running without auto-stopping, and stopping from conflict modal starts Standard", () => {
    render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(5 * 1000);
    });

    fireEvent.click(screen.getByRole("tab", { name: "Standard" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue in Background/i }));

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    fireEvent.click(screen.getByRole("button", { name: "Return" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText(/● Pomodoro Active/i)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(screen.getByText(/● Pomodoro Active/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Standard" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue in Background/i }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    fireEvent.click(screen.getByRole("button", { name: /Stop Pomodoro & Start/i }));

    expect(screen.getByText(/● Tracking Time/i)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("auto-starts short break independently from long break toggle", () => {
    localStorage.setItem(
      "pomodoroSettings",
      JSON.stringify({
        ...DEFAULT_POMODORO_SETTINGS,
        pomodoro: 1,
        shortBreak: 1,
        longBreak: 1,
        autoStartShortBreaks: true,
        autoStartLongBreaks: false,
        longBreakInterval: 2,
      })
    );

    render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    expect(screen.getByRole("tab", { name: "Short Break" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByText(/● Short Break Active/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Fast Forward/i }));
    fireEvent.click(screen.getByRole("button", { name: /Yes, Fast Forward/i }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 01 : 00");
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("0 min");
    expect(screen.getByText(/● Stopped/i)).toBeInTheDocument();
  });

  test("restores running Pomodoro timer across page refresh and catches up elapsed time", () => {
    const { unmount } = render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(15 * 1000);
    });

    unmount();
    act(() => {
      jest.advanceTimersByTime(45 * 1000);
    });

    render(<TimeTracker />);

    const pomodoroTabs = screen.getAllByRole("tab", { name: "Pomodoro" });
    expect(pomodoroTabs).toHaveLength(2);
    pomodoroTabs.forEach((tab) => expect(tab).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 01 : 00");
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("24 min");
    expect(screen.getByText(/● Pomodoro Active/i)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(5 * 1000);
    });
    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 01 : 05");
  });

  test("restores paused Pomodoro timer and catches up completed focus session across refresh", () => {
    localStorage.setItem(
      "pomodoroSettings",
      JSON.stringify({ ...DEFAULT_POMODORO_SETTINGS, pomodoro: 1, shortBreak: 1 })
    );

    const { unmount } = render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(20 * 1000);
    });

    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));
    expect(JSON.parse(localStorage.getItem(POMODORO_RUNTIME_KEY)).accumulatedSeconds).toBe(20);
    unmount();

    const mountedPaused = render(<TimeTracker />);
    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 00 : 20");
    expect(screen.getByText(/● Stopped/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    mountedPaused.unmount();

    act(() => {
      jest.advanceTimersByTime(50 * 1000);
    });

    render(<TimeTracker />);
    expect(screen.getByTestId("elapsed-clock")).toHaveTextContent("00 : 01 : 00");
    expect(screen.getByTestId("countdown-clock")).toHaveTextContent("0 min");
    expect(screen.getByText(/● Stopped/i)).toBeInTheDocument();

    const storedSessions = JSON.parse(localStorage.getItem("sessions"));
    const totalLogged = storedSessions.reduce((sum, s) => sum + s.duration, 0);
    expect(totalLogged).toBe(60);
  });

  test("persists background 5-minute grace timer across refresh and auto-stops if 5 min expire while closed", () => {
    const { unmount } = render(<TimeTracker />);
    fireEvent.click(screen.getByRole("tab", { name: "Pomodoro" }));
    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(10 * 1000);
    });

    fireEvent.click(screen.getByRole("tab", { name: "Standard" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue in Background/i }));

    unmount();
    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });

    const mountedMidGrace = render(<TimeTracker />);
    expect(screen.getByRole("tab", { name: "Standard" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("status")).toHaveTextContent(/auto-stops in 4:00/i);

    mountedMidGrace.unmount();
    act(() => {
      jest.advanceTimersByTime(4 * 60 * 1000 + 5 * 1000);
    });

    render(<TimeTracker />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    const storedSessions = JSON.parse(localStorage.getItem("sessions"));
    expect(storedSessions).toHaveLength(1);
    expect(storedSessions[0].duration).toBe(5 * 60 + 10);
  });
});
