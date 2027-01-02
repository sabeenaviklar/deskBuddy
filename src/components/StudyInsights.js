import { formatDurationShort } from "../utils/analytics";

const GOAL_OPTIONS = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "3h", minutes: 180 },
  { label: "4h", minutes: 240 },
];

/**
 * Renders the Daily Study Goal & Streak card alongside a 7-Day Study Activity chart.
 * @param {Object} props - Component properties.
 * @param {Object} props.analytics - Aggregated analytics from getStudyAnalytics.
 * @param {Function} props.onGoalChange - Callback when the user selects a new daily goal (minutes).
 * @returns {JSX.Element} The StudyInsights section.
 */
function StudyInsights({ analytics, onGoalChange }) {
  const {
    todayStudySeconds,
    goalMinutes,
    goalPercent,
    streakDays,
    last7Days,
  } = analytics;

  const maxMinutes = Math.max(
    goalMinutes,
    ...last7Days.map((day) => day.minutes),
    1
  );
  const hasAnyActivity = last7Days.some((day) => day.minutes > 0);

  return (
    <section className="insights-grid" aria-label="Study Insights">
      <div className="insight-card goal-card">
        <div className="insight-header">
          <div>
            <h3>Daily Study Goal</h3>
            <p className="insight-subtitle">
              {formatDurationShort(todayStudySeconds)} /{" "}
              {formatDurationShort(goalMinutes * 60)} today ({goalPercent}%)
            </p>
          </div>
          <div className="streak-badge" title="Consecutive days with study sessions">
            🔥 {streakDays} {streakDays === 1 ? "Day" : "Days"} Streak
          </div>
        </div>

        <div
          className="goal-progress-track"
          role="progressbar"
          aria-valuenow={goalPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Daily study goal progress"
        >
          <div
            className="goal-progress-fill"
            style={{ width: `${goalPercent}%` }}
          />
        </div>

        <div className="goal-presets">
          <span className="goal-presets-label">Daily target:</span>
          {GOAL_OPTIONS.map((option) => (
            <button
              key={option.minutes}
              type="button"
              className={`goal-chip ${goalMinutes === option.minutes ? "active" : ""}`}
              onClick={() => onGoalChange(option.minutes)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="insight-card activity-card">
        <div className="insight-header">
          <div>
            <h3>7-Day Study Activity</h3>
            <p className="insight-subtitle">Minutes logged per day</p>
          </div>
        </div>

        <div className="activity-chart" role="img" aria-label="7-day study activity bar chart">
          {last7Days.map((day) => {
            const heightPercent =
              day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxMinutes) * 100)) : 4;
            return (
              <div key={day.dateKey} className="activity-bar-col">
                <span className="activity-bar-value">
                  {day.minutes > 0 ? `${day.minutes}m` : ""}
                </span>
                <div className="activity-bar-track">
                  <div
                    className={`activity-bar-fill ${day.isToday ? "today" : ""} ${
                      day.minutes === 0 ? "empty" : ""
                    }`}
                    style={{ height: `${heightPercent}%` }}
                    title={`${day.label}: ${day.minutes} min`}
                  />
                </div>
                <span className={`activity-bar-label ${day.isToday ? "today" : ""}`}>
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>

        {!hasAnyActivity && (
          <p className="activity-empty-hint">
            Start a session in Time Tracker to see your 7-day trend.
          </p>
        )}
      </div>
    </section>
  );
}

export default StudyInsights;
