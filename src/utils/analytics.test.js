import {
  toDateKey,
  formatDurationShort,
  getDailyGoalMinutes,
  setDailyGoalMinutes,
  getStudyAnalytics,
} from "./analytics";

describe("analytics utilities", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("formatDurationShort formats seconds cleanly", () => {
    expect(formatDurationShort(0)).toBe("0m");
    expect(formatDurationShort(1500)).toBe("25m");
    expect(formatDurationShort(3600)).toBe("1h");
    expect(formatDurationShort(5400)).toBe("1h 30m");
  });

  test("getDailyGoalMinutes defaults to 120 and persists updates", () => {
    expect(getDailyGoalMinutes()).toBe(120);
    setDailyGoalMinutes(60);
    expect(getDailyGoalMinutes()).toBe(60);
  });

  test("getStudyAnalytics aggregates sessions, streak, courses, and tasks", () => {
    const today = new Date(2026, 10, 28, 12, 0, 0); // Nov 28, 2026
    const yesterday = new Date(2026, 10, 27, 12, 0, 0);
    const twoDaysAgo = new Date(2026, 10, 26, 12, 0, 0);

    localStorage.setItem(
      "sessions",
      JSON.stringify([
        { id: 1, date: toDateKey(today), duration: 3600 }, // 1h today
        { id: 2, date: toDateKey(yesterday), duration: 1800 }, // 30m yesterday
        { id: 3, date: toDateKey(twoDaysAgo), duration: 1800 }, // 30m 2 days ago
      ])
    );

    localStorage.setItem(
      "course_Mathematics_summary",
      JSON.stringify({ completedLessons: 10, totalLessons: 20, progress: 50 })
    );
    localStorage.setItem(
      "course_Physics_summary",
      JSON.stringify({ completedLessons: 18, totalLessons: 18, progress: 100 })
    );

    localStorage.setItem(
      "hp_tasks",
      JSON.stringify([
        { id: 1, text: "Read chapter 1", status: "done" },
        { id: 2, text: "Solve problems", status: "todo" },
      ])
    );
    localStorage.setItem(
      "deskbuddy_study_schedule",
      JSON.stringify([
        { id: 1, subject: "PPS", completed: true },
        { id: 2, subject: "BEE", completed: false },
      ])
    );

    setDailyGoalMinutes(120);
    const result = getStudyAnalytics(["Mathematics", "Physics"], today);

    expect(result.totalStudySeconds).toBe(7200);
    expect(result.todayStudySeconds).toBe(3600);
    expect(result.goalPercent).toBe(50);
    expect(result.streakDays).toBe(3);
    expect(result.avgCourseProgress).toBe(75);
    expect(result.completedTasks).toBe(2);
    expect(result.totalTasks).toBe(4);
    expect(result.last7Days).toHaveLength(7);
    expect(result.last7Days[6].minutes).toBe(60);
    expect(result.last7Days[6].isToday).toBe(true);
  });

  test("handles malformed localStorage JSON gracefully", () => {
    localStorage.setItem("sessions", "{bad-json");
    localStorage.setItem("hp_tasks", "not-json");
    const result = getStudyAnalytics(["Mathematics"]);

    expect(result.totalStudySeconds).toBe(0);
    expect(result.completedTasks).toBe(0);
    expect(result.streakDays).toBe(0);
  });
});
