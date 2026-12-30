import { render, screen } from "@testing-library/react";
import App from "./App";
import Dashboard from "./pages/Dashboard";
import TimeTracker from "./pages/TimeTracker";
import TodoBoard from "./pages/TodoBoard";
import LeaveTracker from "./pages/LeaveTracker";
import CourseProgress from "./components/CourseProgress";
import {
  readStoredJson,
  readStoredArray,
  readStoredObject,
  writeStoredJson,
} from "./utils/storage";

describe("saved browser data recovery", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  test("stored json helper falls back and clears a damaged entry", () => {
    localStorage.setItem("broken", "{not json");
    expect(readStoredJson("broken", [])).toEqual([]);
    expect(localStorage.getItem("broken")).toBeNull();
  });

  test("stored json helpers reject values with the wrong shape", () => {
    localStorage.setItem("list", JSON.stringify({ count: 3 }));
    expect(readStoredArray("list")).toEqual([]);

    localStorage.setItem("record", JSON.stringify([1, 2, 3]));
    expect(readStoredObject("record")).toBeNull();
  });

  test("stored json helper reports a failed write instead of throwing", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage unavailable");
    });
    expect(writeStoredJson("key", { a: 1 })).toBe(false);
  });

  test("app shows the login screen when the saved user entry is damaged", () => {
    localStorage.setItem("user", "{broken json");
    render(<App />);
    expect(screen.getByRole("button", { name: /Login/i })).toBeInTheDocument();
  });

  test("dashboard still renders when a saved course progress entry is damaged", () => {
    localStorage.setItem("user", JSON.stringify({ name: "Alex" }));
    localStorage.setItem("course_Mathematics_summary", "not json at all");
    render(
      <Dashboard setUser={() => {}} darkMode={false} setDarkMode={() => {}} />
    );
    expect(screen.getByText(/Welcome back, Alex/i)).toBeInTheDocument();
  });

  test("time tracker still renders when saved sessions are damaged", () => {
    localStorage.setItem("sessions", "[{");
    render(<TimeTracker />);
    expect(screen.getByText(/Track Your Time/i)).toBeInTheDocument();
  });

  test("time tracker ignores saved session entries without a usable duration", () => {
    localStorage.setItem(
      "sessions",
      JSON.stringify([{ id: 1, duration: "long" }, null, { id: 2, duration: 60 }])
    );
    render(<TimeTracker />);
    expect(screen.getByText(/Total Today:/i)).toBeInTheDocument();
  });

  test("todo board still renders when saved tasks are damaged", () => {
    localStorage.setItem("hp_tasks", "###");
    render(<TodoBoard />);
    expect(screen.getByText(/Wizard Tasks Board/i)).toBeInTheDocument();
  });

  test("leave tracker still renders when saved leave entries are damaged", () => {
    localStorage.setItem("leaveData", "{");
    render(<LeaveTracker />);
    expect(screen.getByText(/Leave Tracker/i)).toBeInTheDocument();
  });

  test("course progress still renders when saved tasks are damaged", () => {
    localStorage.setItem("course_Physics", "broken[");
    render(<CourseProgress course="Physics" goBack={() => {}} />);
    expect(screen.getByText(/No tasks added yet/i)).toBeInTheDocument();
  });
});
