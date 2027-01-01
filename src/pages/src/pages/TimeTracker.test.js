import { render, screen } from "@testing-library/react";
import TimeTracker from "./TimeTracker";

const DAY = 24 * 60 * 60 * 1000;

const session = (daysAgo, duration) => ({
  id: Date.now() - daysAgo * DAY,
  duration,
  start: "10:00",
  end: "11:00",
});

const dailyTotal = () =>
  screen.getByText("Total Today:").closest(".daily-total");

beforeEach(() => {
  localStorage.clear();
});

test("Total Today only counts sessions from the current day", () => {
  localStorage.setItem(
    "sessions",
    JSON.stringify([session(0, 3600), session(3, 7200)])
  );

  render(<TimeTracker />);

  expect(dailyTotal()).toHaveTextContent("01 : 00 : 00");
});

test("a saved session keeps its own day when it is stored with a date", () => {
  const old = { ...session(2, 5400), date: "2000-01-01" };
  localStorage.setItem("sessions", JSON.stringify([old, session(0, 60)]));

  render(<TimeTracker />);

  expect(dailyTotal()).toHaveTextContent("00 : 01 : 00");
});

test("a session stored today counts towards today's total", () => {
  localStorage.setItem("sessions", JSON.stringify([session(0, 90)]));

  render(<TimeTracker />);

  expect(dailyTotal()).toHaveTextContent("00 : 01 : 30");
});
