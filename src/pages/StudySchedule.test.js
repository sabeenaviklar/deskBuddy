import { render, screen, fireEvent, act } from "@testing-library/react";
import StudySchedule, {
  formatTime12,
  calculateDuration,
  isSlotActiveNow,
  isValidSession,
  isValidSchedule,
  generateUniqueSessionId,
  sessionsOverlap,
  findOverlappingSession,
} from "./StudySchedule";

describe("StudySchedule Component", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  test("helper functions format time and duration correctly", () => {
    expect(formatTime12("09:00")).toBe("9:00 AM");
    expect(formatTime12("13:45")).toBe("1:45 PM");
    expect(formatTime12("00:30")).toBe("12:30 AM");
    expect(formatTime12("12:00")).toBe("12:00 PM");

    expect(calculateDuration("09:00", "10:30")).toBe("1h 30m");
    expect(calculateDuration("10:00", "11:00")).toBe("1h");
    expect(calculateDuration("14:00", "14:45")).toBe("45m");
  });

  test("isValidSession and isValidSchedule validate structure correctly", () => {
    expect(isValidSession(null)).toBe(false);
    expect(isValidSession({})).toBe(false);
    expect(
      isValidSession({
        id: 1,
        subject: "Math",
        day: "Monday",
        startTime: "09:00",
        endTime: "10:00",
      })
    ).toBe(true);

    expect(isValidSchedule({})).toBe(false);
    expect(isValidSchedule("invalid")).toBe(false);
    expect(isValidSchedule([{}])).toBe(false);
    expect(
      isValidSchedule([
        {
          id: 1,
          subject: "Math",
          day: "Monday",
          startTime: "09:00",
          endTime: "10:00",
        },
      ])
    ).toBe(true);
  });

  test("generateUniqueSessionId prevents ID collisions", () => {
    const fixedTime = 1700000000000;
    jest.spyOn(Date, "now").mockReturnValue(fixedTime);

    const existingSessions = [{ id: fixedTime }, { id: fixedTime + 1 }];
    const uniqueId = generateUniqueSessionId(existingSessions);

    expect(uniqueId).toBe(fixedTime + 2);
  });

  test("isSlotActiveNow correctly identifies whether a slot is currently ongoing", () => {
    // 2026-11-09 is a Monday
    const monday10AM = new Date("2026-11-09T10:00:00");
    expect(isSlotActiveNow("Monday", "09:30", "10:30", monday10AM)).toBe(true);
    expect(isSlotActiveNow("Monday", "10:30", "11:30", monday10AM)).toBe(false);
    expect(isSlotActiveNow("Tuesday", "09:30", "10:30", monday10AM)).toBe(false);
  });

  test("recovers gracefully when localStorage contains invalid non-array JSON", () => {
    localStorage.setItem("deskbuddy_study_schedule", JSON.stringify({}));
    render(<StudySchedule />);

    // Should not crash and should render default schedule
    expect(screen.getByText(/Study Schedule/i)).toBeInTheDocument();
    expect(screen.getByText("Planned Sessions")).toBeInTheDocument();
  });

  test("handles storage quota exceeded errors gracefully", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    render(<StudySchedule />);

    expect(
      screen.getByText(
        /Storage quota reached or unavailable\. Your schedule changes could not be saved\./i
      )
    ).toBeInTheDocument();
  });

  test("renders study schedule title and metrics", () => {
    render(<StudySchedule />);
    expect(screen.getByText(/Study Schedule/i)).toBeInTheDocument();
    expect(screen.getByText(/Planned Sessions/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Completed/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Progress/i)).toBeInTheDocument();
  });

  test("can switch to All Days tab and view sessions", () => {
    render(<StudySchedule />);
    const allDaysTab = screen.getByText(/All Days/i);
    fireEvent.click(allDaysTab);

    // Initial default items should be present
    expect(screen.getByText("Mathematics")).toBeInTheDocument();
    expect(screen.getByText("Physics")).toBeInTheDocument();
  });

  test("can open the form and add a new study session", () => {
    render(<StudySchedule />);

    // Open add session form
    const addToggleBtn = screen.getByRole("button", {
      name: /Add Study Session/i,
    });
    fireEvent.click(addToggleBtn);

    expect(screen.getByText("Add New Study Session")).toBeInTheDocument();

    // Fill in form
    const subjectInput = screen.getByPlaceholderText(/e\.g\. Mathematics/i);
    fireEvent.change(subjectInput, { target: { value: "Chemistry Lab" } });

    const topicInput = screen.getByPlaceholderText(/e\.g\. Chapter 4/i);
    fireEvent.change(topicInput, { target: { value: "Organic compounds" } });

    // Sunday has no default sessions, so 09:00-10:30 cannot clash
    fireEvent.change(screen.getByLabelText(/Day of Week/i), {
      target: { value: "Sunday" },
    });

    // Submit form
    const submitBtn = screen.getByRole("button", {
      name: /Save to Schedule/i,
    });
    fireEvent.click(submitBtn);

    // Should now display Chemistry Lab
    expect(screen.getByText("Chemistry Lab")).toBeInTheDocument();
    expect(screen.getByText("Organic compounds")).toBeInTheDocument();
  });

  test("validates that end time is after start time", () => {
    render(<StudySchedule />);

    const addToggleBtn = screen.getByRole("button", {
      name: /Add Study Session/i,
    });
    fireEvent.click(addToggleBtn);

    const subjectInput = screen.getByPlaceholderText(/e\.g\. Mathematics/i);
    fireEvent.change(subjectInput, { target: { value: "Biology" } });

    // Set invalid times (endTime before startTime)
    const startTimeInput = screen.getByLabelText(/Start Time/i);
    const endTimeInput = screen.getByLabelText(/End Time/i);

    fireEvent.change(startTimeInput, { target: { value: "14:00" } });
    fireEvent.change(endTimeInput, { target: { value: "13:00" } });

    const submitBtn = screen.getByRole("button", {
      name: /Save to Schedule/i,
    });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/End time must be later than start time/i)
    ).toBeInTheDocument();
  });

  test("toggles completion and deletes a session", () => {
    render(<StudySchedule />);
    const allDaysTab = screen.getByText(/All Days/i);
    fireEvent.click(allDaysTab);

    // Find a completion button
    const completeButtons = screen.getAllByRole("button", {
      name: /Mark Done|Completed/i,
    });
    expect(completeButtons.length).toBeGreaterThan(0);

    // Find delete buttons
    const deleteButtons = screen.getAllByRole("button", {
      name: "✖",
    });
    const initialCount = deleteButtons.length;
    fireEvent.click(deleteButtons[0]);

    const remainingDeleteButtons = screen.getAllByRole("button", {
      name: "✖",
    });
    expect(remainingDeleteButtons.length).toBe(initialCount - 1);
  });

  test("clicking a preset chip fills the subject field", () => {
    render(<StudySchedule />);

    const addToggleBtn = screen.getByRole("button", {
      name: /Add Study Session/i,
    });
    fireEvent.click(addToggleBtn);

    const mathChip = screen.getByRole("button", { name: "Mathematics" });
    fireEvent.click(mathChip);

    const subjectInput = screen.getByPlaceholderText(/e\.g\. Mathematics/i);
    expect(subjectInput.value).toBe("Mathematics");
  });

  test("shows empty state when a day has no sessions", () => {
    render(<StudySchedule />);

    // Switch to Sunday
    const sundayTab = screen.getByRole("button", { name: /^Sunday/i });
    fireEvent.click(sundayTab);

    expect(
      screen.getByText(/No sessions scheduled for Sunday/i)
    ).toBeInTheDocument();
  });

  test("sessionsOverlap detects same-day clashes only", () => {
    const math = { day: "Monday", startTime: "09:00", endTime: "10:30" };
    // Partial overlap, containment, and identical slot all clash
    expect(
      sessionsOverlap(math, { day: "Monday", startTime: "10:00", endTime: "11:00" })
    ).toBe(true);
    expect(
      sessionsOverlap(math, { day: "Monday", startTime: "09:30", endTime: "10:00" })
    ).toBe(true);
    expect(sessionsOverlap(math, { ...math })).toBe(true);
    // Back-to-back sessions are fine
    expect(
      sessionsOverlap(math, { day: "Monday", startTime: "10:30", endTime: "11:30" })
    ).toBe(false);
    expect(
      sessionsOverlap(math, { day: "Monday", startTime: "08:00", endTime: "09:00" })
    ).toBe(false);
    // Same slot on a different day is fine
    expect(
      sessionsOverlap(math, { day: "Tuesday", startTime: "09:00", endTime: "10:30" })
    ).toBe(false);
    // Invalid input never reports a clash
    expect(sessionsOverlap(math, null)).toBe(false);
    expect(
      sessionsOverlap(math, { day: "Monday", startTime: "x", endTime: "y" })
    ).toBe(false);
  });

  test("findOverlappingSession returns the conflicting session", () => {
    const schedule = [
      { id: 1, subject: "Mathematics", day: "Monday", startTime: "09:00", endTime: "10:30" },
      { id: 2, subject: "Physics", day: "Monday", startTime: "11:00", endTime: "12:30" },
    ];
    expect(
      findOverlappingSession(schedule, { day: "Monday", startTime: "12:00", endTime: "13:00" })
    ).toBe(schedule[1]);
    expect(
      findOverlappingSession(schedule, { day: "Monday", startTime: "10:30", endTime: "11:00" })
    ).toBeNull();
    expect(findOverlappingSession(null, schedule[0])).toBeNull();
  });

  test("rejects adding a session that overlaps an existing one", () => {
    // Default schedule has Mathematics on Monday 09:00-10:30
    render(<StudySchedule />);
    fireEvent.click(screen.getByRole("button", { name: /Add Study Session/i }));

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Mathematics/i), {
      target: { value: "Biology Lab" },
    });
    fireEvent.change(screen.getByLabelText(/Day of Week/i), {
      target: { value: "Monday" },
    });
    fireEvent.change(screen.getByLabelText(/Start Time/i), {
      target: { value: "10:00" },
    });
    fireEvent.change(screen.getByLabelText(/End Time/i), {
      target: { value: "11:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save to Schedule/i }));

    expect(
      screen.getByText(/This overlaps with "Mathematics" on Monday/i)
    ).toBeInTheDocument();
    expect(screen.queryByText("Biology Lab")).not.toBeInTheDocument();
  });

  test("allows a back-to-back session after an existing one", () => {
    render(<StudySchedule />);
    fireEvent.click(screen.getByRole("button", { name: /Add Study Session/i }));

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Mathematics/i), {
      target: { value: "Biology Lab" },
    });
    fireEvent.change(screen.getByLabelText(/Day of Week/i), {
      target: { value: "Monday" },
    });
    fireEvent.change(screen.getByLabelText(/Start Time/i), {
      target: { value: "10:30" },
    });
    fireEvent.change(screen.getByLabelText(/End Time/i), {
      target: { value: "11:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save to Schedule/i }));

    expect(screen.getByText("Biology Lab")).toBeInTheDocument();
  });
});
