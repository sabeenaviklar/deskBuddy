import { render, screen, fireEvent, act } from "@testing-library/react";
import TimeTracker, {
  getLocalDateKey,
  isSessionOnDate,
} from "./TimeTracker";

describe("TimeTracker date helpers", () => {
  test("getLocalDateKey formats local calendar date as YYYY-MM-DD", () => {
    const sampleDate = new Date(2026, 11, 6, 23, 45, 0);
    expect(getLocalDateKey(sampleDate)).toBe("2026-12-06");

    const singleDigitDate = new Date(2026, 0, 5, 0, 15, 0);
    expect(getLocalDateKey(singleDigitDate)).toBe("2026-01-05");
  });

  test("isSessionOnDate matches today and safely rejects missing or invalid dates", () => {
    const todayKey = "2026-12-06";

    expect(isSessionOnDate({ id: 1, date: "2026-12-06" }, todayKey)).toBe(true);
    expect(isSessionOnDate({ id: 2, date: "2026-12-05" }, todayKey)).toBe(false);
    expect(isSessionOnDate({ id: 3, duration: 120 }, todayKey)).toBe(false);
    expect(isSessionOnDate({ id: 4, date: null }, todayKey)).toBe(false);
    expect(isSessionOnDate({ id: 5, date: "" }, todayKey)).toBe(false);
    expect(isSessionOnDate({ id: 6, date: "not-a-date" }, todayKey)).toBe(false);
    expect(isSessionOnDate(null, todayKey)).toBe(false);
  });
});

describe("TimeTracker component", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 6, 10, 0, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
    localStorage.clear();
  });

  test("records a new session with the current local date and displays it", () => {
    render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(65000);
    });

    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));

    const saved = JSON.parse(localStorage.getItem("sessions"));
    expect(saved).toHaveLength(1);
    expect(saved[0].date).toBe("2026-12-06");
    expect(saved[0].duration).toBe(65);

    expect(screen.getByText(/Total Today:/i)).toHaveTextContent("00 : 01 : 05");
    expect(
      screen.queryByText(/Start tracking to record your first session/i)
    ).not.toBeInTheDocument();
  });

  test("displays and sums only today's sessions while preserving previous days' sessions", () => {
    const existingSessions = [
      {
        id: 1,
        date: "2026-12-06",
        duration: 120,
        start: "09:00 AM",
        end: "09:02 AM",
      },
      {
        id: 2,
        date: "2026-12-05",
        duration: 600,
        start: "08:00 PM",
        end: "08:10 PM",
      },
    ];
    localStorage.setItem("sessions", JSON.stringify(existingSessions));

    render(<TimeTracker />);

    expect(screen.getByText(/09:00 AM — 09:02 AM/)).toBeInTheDocument();
    expect(screen.queryByText(/08:00 PM — 08:10 PM/)).not.toBeInTheDocument();
    expect(screen.getByText(/Total Today:/i)).toHaveTextContent("00 : 02 : 00");

    const persisted = JSON.parse(localStorage.getItem("sessions"));
    expect(persisted).toHaveLength(2);
    expect(persisted.find((s) => s.id === 2)).toBeTruthy();
  });

  test("handles existing sessions without a date safely and excludes them from today's total", () => {
    const legacySessions = [
      {
        id: 101,
        duration: 300,
        start: "07:00 AM",
        end: "07:05 AM",
      },
      {
        id: 102,
        date: "2026-12-06",
        duration: 45,
        start: "09:30 AM",
        end: "09:30 AM",
      },
    ];
    localStorage.setItem("sessions", JSON.stringify(legacySessions));

    render(<TimeTracker />);

    expect(screen.queryByText(/07:00 AM — 07:05 AM/)).not.toBeInTheDocument();
    expect(screen.getByText(/09:30 AM — 09:30 AM/)).toBeInTheDocument();
    expect(screen.getByText(/Total Today:/i)).toHaveTextContent("00 : 00 : 45");

    const persisted = JSON.parse(localStorage.getItem("sessions"));
    expect(persisted).toHaveLength(2);
    expect(persisted.find((s) => s.id === 101)).toBeTruthy();
  });

  test("shows empty state when only historical or dateless sessions exist", () => {
    localStorage.setItem(
      "sessions",
      JSON.stringify([
        {
          id: 201,
          date: "2026-12-05",
          duration: 180,
          start: "04:00 PM",
          end: "04:03 PM",
        },
        {
          id: 202,
          duration: 90,
          start: "05:00 PM",
          end: "05:01 PM",
        },
      ])
    );

    render(<TimeTracker />);

    expect(
      screen.getByText(/Start tracking to record your first session/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Total Today:/i)).toHaveTextContent("00 : 00 : 00");
  });
});
