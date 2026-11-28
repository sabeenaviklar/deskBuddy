const DEFAULT_GOAL_MINUTES = 120;
const GOAL_STORAGE_KEY = "deskbuddy_daily_goal_minutes";

/**
 * Safely parses a JSON string from localStorage, returning fallback on error or null.
 * @param {string|null} raw - Raw string from localStorage.
 * @param {*} fallback - Default value if parsing fails or raw is empty.
 * @returns {*} Parsed value or fallback.
 */
function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Formats a Date object as a local YYYY-MM-DD key.
 * @param {Date} [date=new Date()] - Target date.
 * @returns {string} Local date string in YYYY-MM-DD format.
 */
export function toDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a duration in seconds into a concise human-readable string (e.g. "1h 30m").
 * @param {number} totalSeconds - Total seconds.
 * @returns {string} Formatted duration.
 */
export function formatDurationShort(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Resolves the YYYY-MM-DD date key for a TimeTracker session.
 * Falls back to the session's timestamp id for legacy sessions without a date field.
 * @param {Object} session - Study session object.
 * @returns {string|null} Date key or null if unavailable.
 */
function getSessionDateKey(session) {
  if (session?.date && /^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
    return session.date;
  }
  if (typeof session?.id === "number" && session.id > 0) {
    const d = new Date(session.id);
    if (!Number.isNaN(d.getTime())) {
      return toDateKey(d);
    }
  }
  return null;
}

/**
 * Reads and persists the user's daily study goal in minutes.
 * @returns {number} Daily goal in minutes.
 */
export function getDailyGoalMinutes() {
  const raw = Number(localStorage.getItem(GOAL_STORAGE_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_GOAL_MINUTES;
}

/**
 * Saves the user's daily study goal in minutes to localStorage.
 * @param {number} minutes - Goal in minutes.
 */
export function setDailyGoalMinutes(minutes) {
  if (Number.isFinite(minutes) && minutes > 0) {
    localStorage.setItem(GOAL_STORAGE_KEY, String(minutes));
  }
}

/**
 * Computes consecutive study streak days ending today (or yesterday if today has no sessions yet).
 * @param {Object<string, number>} secondsByDate - Map of YYYY-MM-DD to total seconds.
 * @param {Date} today - Reference date.
 * @returns {number} Consecutive streak in days.
 */
function calculateStreak(secondsByDate, today) {
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = toDateKey(cursor);

  if (!(secondsByDate[todayKey] > 0)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (secondsByDate[toDateKey(cursor)] > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Aggregates live study analytics across TimeTracker, CourseProgress, TodoBoard, and StudySchedule.
 * @param {string[]} courses - List of course titles to average progress over.
 * @param {Date} [today=new Date()] - Reference date for today/7-day calculations.
 * @returns {Object} Aggregated analytics object.
 */
export function getStudyAnalytics(courses = [], today = new Date()) {
  const sessions = safeParse(localStorage.getItem("sessions"), []);
  const secondsByDate = {};
  let totalStudySeconds = 0;

  if (Array.isArray(sessions)) {
    for (const session of sessions) {
      const duration = Number(session?.duration) || 0;
      if (duration <= 0) continue;
      totalStudySeconds += duration;
      const dateKey = getSessionDateKey(session);
      if (dateKey) {
        secondsByDate[dateKey] = (secondsByDate[dateKey] || 0) + duration;
      }
    }
  }

  const todayKey = toDateKey(today);
  const todayStudySeconds = secondsByDate[todayKey] || 0;
  const goalMinutes = getDailyGoalMinutes();
  const goalSeconds = goalMinutes * 60;
  const goalPercent = goalSeconds > 0
    ? Math.min(100, Math.round((todayStudySeconds / goalSeconds) * 100))
    : 0;

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const last7Days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const dateKey = toDateKey(d);
    const minutes = Math.round((secondsByDate[dateKey] || 0) / 60);
    last7Days.push({
      dateKey,
      label: dayNames[d.getDay()],
      minutes,
      isToday: offset === 0,
    });
  }

  let avgCourseProgress = 0;
  if (courses.length > 0) {
    const totalProgress = courses.reduce((sum, course) => {
      const summary = safeParse(localStorage.getItem(`course_${course}_summary`), null);
      return sum + (Number(summary?.progress) || 0);
    }, 0);
    avgCourseProgress = Math.round(totalProgress / courses.length);
  }

  const todoTasks = safeParse(localStorage.getItem("hp_tasks"), []);
  const scheduleTasks = safeParse(localStorage.getItem("deskbuddy_study_schedule"), []);

  const validTodos = Array.isArray(todoTasks) ? todoTasks : [];
  const validSchedule = Array.isArray(scheduleTasks) ? scheduleTasks : [];

  const completedTasks =
    validTodos.filter((t) => t?.status === "done").length +
    validSchedule.filter((s) => s?.completed === true).length;

  const totalTasks = validTodos.length + validSchedule.length;

  return {
    totalStudySeconds,
    todayStudySeconds,
    goalMinutes,
    goalPercent,
    streakDays: calculateStreak(secondsByDate, today),
    last7Days,
    avgCourseProgress,
    completedTasks,
    totalTasks,
  };
}
