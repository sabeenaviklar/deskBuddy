import { render, screen, fireEvent, act } from "@testing-library/react";
import TimeTracker from "./TimeTracker";

describe("TimeTracker Component", () => {
  const BASE_TIME = new Date("2027-01-01T10:00:00.000Z").getTime();

  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    jest.setSystemTime(BASE_TIME);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("preserves original runningStart across a refresh and saves full duration on pause", () => {
    const { unmount } = render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));

    // Wait 2 minutes
    act(() => {
      jest.advanceTimersByTime(120 * 1000);
    });
    expect(screen.getByText("00 : 02 : 00")).toBeInTheDocument();

    // Simulate page refresh (unmount & remount)
    unmount();
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));

    render(<TimeTracker />);
    expect(screen.getByText("● Tracking Time")).toBeInTheDocument();
    expect(screen.getByText("00 : 02 : 00")).toBeInTheDocument();
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));

    // Wait 1 more minute
    act(() => {
      jest.advanceTimersByTime(60 * 1000);
    });
    expect(screen.getByText("00 : 03 : 00")).toBeInTheDocument();

    // Pause and verify saved session has full 3 minutes (180 seconds)
    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));

    expect(localStorage.getItem("runningStart")).toBeNull();
    const savedSessions = JSON.parse(localStorage.getItem("sessions"));
    expect(savedSessions).toHaveLength(1);
    expect(savedSessions[0].duration).toBe(180);
    expect(screen.getByText("● Stopped")).toBeInTheDocument();
  });

  test("preserves original runningStart across multiple refreshes", () => {
    const { unmount } = render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));

    act(() => {
      jest.advanceTimersByTime(45 * 1000);
    });
    unmount();

    const secondMount = render(<TimeTracker />);
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));
    expect(screen.getByText("00 : 00 : 45")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(75 * 1000);
    });
    secondMount.unmount();

    render(<TimeTracker />);
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));
    expect(screen.getByText("00 : 02 : 00")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(30 * 1000);
    });
    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));

    const savedSessions = JSON.parse(localStorage.getItem("sessions"));
    expect(savedSessions).toHaveLength(1);
    expect(savedSessions[0].duration).toBe(150);
  });

  test("cleans up running interval on unmount without clearing runningStart", () => {
    const clearIntervalSpy = jest.spyOn(global, "clearInterval");
    const { unmount } = render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(localStorage.getItem("runningStart")).toBe(String(BASE_TIME));
  });

  test("ignores and removes invalid runningStart values in localStorage", () => {
    localStorage.setItem("runningStart", "not-a-timestamp");
    render(<TimeTracker />);

    expect(screen.getByText("● Stopped")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("00 : 00 : 00");
    expect(localStorage.getItem("runningStart")).toBeNull();
  });

  test("clamps elapsed time to zero when saved runningStart is in the future", () => {
    localStorage.setItem("runningStart", String(BASE_TIME + 60 * 1000));
    render(<TimeTracker />);

    expect(screen.getByText("● Tracking Time")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("00 : 00 : 00");
  });

  test("reset clears runningStart and stops timer without saving a session", () => {
    render(<TimeTracker />);

    fireEvent.click(screen.getByRole("button", { name: /Start/i }));
    act(() => {
      jest.advanceTimersByTime(90 * 1000);
    });
    expect(screen.getByText("00 : 01 : 30")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));

    expect(screen.getByText("● Stopped")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("00 : 00 : 00");
    expect(localStorage.getItem("runningStart")).toBeNull();
    expect(JSON.parse(localStorage.getItem("sessions"))).toEqual([]);
  });
});
