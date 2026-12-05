import { render, screen, fireEvent, act } from "@testing-library/react";
import TimeTracker from "./TimeTracker";

describe("TimeTracker", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    localStorage.setItem("user", JSON.stringify({ name: "Alex" }));
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    localStorage.clear();
  });

  test("renders greeting, stopwatch mode, and empty sessions state", () => {
    render(<TimeTracker />);
    expect(screen.getByText(/Alex/i)).toBeInTheDocument();
    expect(screen.getAllByText(/00 : 00 : 00/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/Start tracking to record your first session/i)
    ).toBeInTheDocument();
  });

  test("starts, counts elapsed seconds, and saves a tagged session on stop", () => {
    render(<TimeTracker />);

    const labelInput = screen.getByLabelText(/Session label/i);
    fireEvent.change(labelInput, { target: { value: "Algorithms" } });

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.getByText(/00 : 00 : 05/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Stop & Save/i }));

    expect(screen.getByText(/Algorithms/)).toBeInTheDocument();
    expect(screen.getAllByText(/00 : 00 : 00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/00 : 00 : 05/).length).toBeGreaterThanOrEqual(1);
  });

  test("preserves elapsed time when resuming from saved runningStart", () => {
    const tenSecondsAgo = Date.now() - 10000;
    localStorage.setItem("runningStart", String(tenSecondsAgo));
    localStorage.setItem("runningMode", "stopwatch");

    render(<TimeTracker />);

    expect(screen.getByText(/00 : 00 : 10/)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(screen.getByText(/00 : 00 : 13/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Stop & Save/i }));
    expect(screen.getAllByText(/00 : 00 : 13/).length).toBeGreaterThanOrEqual(1);
  });

  test("switches to Pomodoro 25m focus mode and resets cleanly", () => {
    render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Pomodoro/i }));
    expect(screen.getByText(/00 : 25 : 00/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByText(/00 : 24 : 58/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    expect(screen.getByText(/00 : 25 : 00/)).toBeInTheDocument();
  });

  test("deletes individual sessions and clears all sessions", () => {
    localStorage.setItem(
      "sessions",
      JSON.stringify([
        { id: 1, duration: 60, label: "Math", mode: "stopwatch", start: "10:00", end: "10:01" },
        { id: 2, duration: 120, label: "Physics", mode: "pomodoro", start: "11:00", end: "11:02" },
      ])
    );

    render(<TimeTracker />);
    expect(screen.getByText(/Math/)).toBeInTheDocument();
    expect(screen.getByText(/Physics/)).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole("button", { name: /Delete session/i });
    fireEvent.click(deleteButtons[0]);

    expect(screen.queryByText(/Math/)).not.toBeInTheDocument();
    expect(screen.getByText(/Physics/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Clear All/i }));
    expect(screen.queryByText(/Physics/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Start tracking to record your first session/i)
    ).toBeInTheDocument();
  });

  test("handles corrupted localStorage JSON gracefully", () => {
    localStorage.setItem("user", "{broken-json");
    localStorage.setItem("sessions", "{broken-json");

    render(<TimeTracker />);
    expect(screen.getByText(/User/)).toBeInTheDocument();
    expect(
      screen.getByText(/Start tracking to record your first session/i)
    ).toBeInTheDocument();
  });
});
