import { render, screen, fireEvent } from "@testing-library/react";
import Dashboard from "./Dashboard";

describe("Dashboard Navigation", () => {
  beforeEach(() => {
    localStorage.setItem("user", JSON.stringify({ name: "Alex" }));
  });

  afterEach(() => {
    localStorage.clear();
  });

  test("renders Dashboard and can navigate to Study Schedule", () => {
    render(<Dashboard setUser={() => {}} darkMode={false} setDarkMode={() => {}} />);

    expect(screen.getByText(/Welcome back, Alex/i)).toBeInTheDocument();

    const scheduleBtn = screen.getByRole("button", { name: /Study Schedule/i });
    fireEvent.click(scheduleBtn);

    expect(screen.getByText(/📅 Study Schedule/i)).toBeInTheDocument();
  });

  test("renders live study stats, streak, and allows changing daily goal", () => {
    const today = new Date();
    const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;

    localStorage.setItem(
      "sessions",
      JSON.stringify([{ id: 1, date: dateKey, duration: 1800 }])
    );
    localStorage.setItem(
      "hp_tasks",
      JSON.stringify([{ id: 1, text: "Revise", status: "done" }])
    );

    render(<Dashboard setUser={() => {}} darkMode={false} setDarkMode={() => {}} />);

    expect(screen.getByText(/Study \(30m today\)/i)).toBeInTheDocument();
    expect(screen.getByText("1 / 1")).toBeInTheDocument();
    expect(screen.getByText(/1 Day Streak/i)).toBeInTheDocument();
    expect(screen.getByText(/7-Day Study Activity/i)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");

    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    expect(localStorage.getItem("deskbuddy_daily_goal_minutes")).toBe("60");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });
});
