import { useState, useEffect, useMemo, useRef } from "react";

export const HOUSES = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];

export const HOUSE_COLORS = {
  Gryffindor: "#7f1d1d",
  Slytherin: "#14532d",
  Ravenclaw: "#1e3a8a",
  Hufflepuff: "#92400e",
};

export const PRIORITIES = ["High", "Medium", "Low"];

export const PRIORITY_ORDER = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export const CATEGORIES = [
  "General",
  "Mathematics",
  "Physics",
  "PPS",
  "BEE",
  "Chemistry",
  "Data Structures",
  "English",
];

const VALID_STATUSES = ["todo", "progress", "done"];
const STORAGE_KEY = "hp_tasks";

/**
 * Returns today's local date formatted as "YYYY-MM-DD".
 * @param {Date} [date=new Date()] - Reference date object.
 * @returns {string} Local date string.
 */
export const getTodayDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Validates whether an object represents a minimally valid stored task.
 * @param {any} task - Candidate task object.
 * @returns {boolean} True if valid.
 */
export const isValidTask = (task) => {
  return (
    Boolean(task) &&
    typeof task === "object" &&
    (typeof task.id === "string" || typeof task.id === "number") &&
    typeof task.text === "string" &&
    task.text.trim().length > 0
  );
};

/**
 * Normalizes a task (including legacy stored tasks) to the full task schema.
 * @param {Object} task - Raw task object.
 * @returns {Object} Normalized task object.
 */
export const normalizeTask = (task) => {
  const status = VALID_STATUSES.includes(task.status) ? task.status : "todo";
  const house = HOUSES.includes(task.house) ? task.house : HOUSES[0];
  const priority = PRIORITIES.includes(task.priority) ? task.priority : "Medium";
  const category =
    typeof task.category === "string" && task.category.trim()
      ? task.category.trim()
      : "General";
  const description =
    typeof task.description === "string" ? task.description : "";
  const dueDate =
    typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? task.dueDate
      : "";
  const createdAt =
    typeof task.createdAt === "string" ? task.createdAt : new Date().toISOString();

  return {
    id: task.id,
    text: task.text.trim(),
    description,
    status,
    priority,
    category,
    dueDate,
    house,
    createdAt,
  };
};

/**
 * Generates an ID guaranteed to be unique across existing tasks.
 * @param {Array<{id: number|string}>} existingTasks - Current task list.
 * @returns {number} Unique numeric identifier.
 */
export const generateUniqueTaskId = (existingTasks = []) => {
  const existingIds = new Set(existingTasks.map((t) => t.id));
  let candidate = Date.now();
  while (existingIds.has(candidate)) {
    candidate += 1;
  }
  return candidate;
};

/**
 * Returns true if a non-completed task's due date is strictly before today.
 * @param {Object} task - Task object.
 * @param {string} [todayStr=getTodayDateString()] - Today's date string ("YYYY-MM-DD").
 * @returns {boolean} True when overdue.
 */
export const isTaskOverdue = (task, todayStr = getTodayDateString()) => {
  if (!task || task.status === "done" || !task.dueDate) return false;
  return task.dueDate < todayStr;
};

/**
 * Returns true if a non-completed task is due today.
 * @param {Object} task - Task object.
 * @param {string} [todayStr=getTodayDateString()] - Today's date string ("YYYY-MM-DD").
 * @returns {boolean} True when due today.
 */
export const isTaskDueToday = (task, todayStr = getTodayDateString()) => {
  if (!task || task.status === "done" || !task.dueDate) return false;
  return task.dueDate === todayStr;
};

/**
 * Formats a "YYYY-MM-DD" date string safely in local time (e.g. "Dec 31").
 * @param {string} dateStr - ISO date string without time.
 * @returns {string} Friendly formatted date string.
 */
export const formatDueDate = (dateStr) => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

/**
 * Filters and sorts tasks according to active toolbar controls.
 * @param {Array<Object>} tasks - Normalized task list.
 * @param {Object} options - Filter and sort settings.
 * @returns {Array<Object>} Filtered and sorted tasks.
 */
export const filterAndSortTasks = (
  tasks,
  {
    searchQuery = "",
    priorityFilter = "All",
    categoryFilter = "All",
    houseFilter = "All",
    sortBy = "newest",
  } = {}
) => {
  const query = searchQuery.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    if (priorityFilter !== "All" && task.priority !== priorityFilter) {
      return false;
    }
    if (categoryFilter !== "All" && task.category !== categoryFilter) {
      return false;
    }
    if (houseFilter !== "All" && task.house !== houseFilter) {
      return false;
    }
    if (query) {
      const haystack = `${task.text} ${task.description || ""} ${
        task.category || ""
      } ${task.house || ""}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === "priority") {
      const diff =
        (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
      if (diff !== 0) return diff;
    } else if (sortBy === "dueDate") {
      if (a.dueDate && b.dueDate) {
        const diff = a.dueDate.localeCompare(b.dueDate);
        if (diff !== 0) return diff;
      } else if (a.dueDate) {
        return -1;
      } else if (b.dueDate) {
        return 1;
      }
    } else if (sortBy === "title") {
      const diff = a.text.localeCompare(b.text);
      if (diff !== 0) return diff;
    }

    // Default / tie-breaker: newest first
    const aTime = Date.parse(a.createdAt) || 0;
    const bTime = Date.parse(b.createdAt) || 0;
    if (bTime !== aTime) return bTime - aTime;
    return String(b.id).localeCompare(String(a.id));
  });
};

function loadInitialTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidTask).map(normalizeTask);
  } catch {
    return [];
  }
}

/**
 * Wizard Tasks Board with full task management: priorities, categories, due dates,
 * descriptions, inline editing, search/filter/sort, drag-and-drop, and summary metrics.
 * @returns {JSX.Element} The rendered TodoBoard view.
 */
function TodoBoard() {
  const [tasks, setTasks] = useState(loadInitialTasks);
  const [text, setText] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("General");
  const [dueDate, setDueDate] = useState("");
  const [selectedHouse, setSelectedHouse] = useState("Random");
  const [showDetails, setShowDetails] = useState(false);

  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [storageError, setStorageError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [houseFilter, setHouseFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editForm, setEditForm] = useState({
    text: "",
    description: "",
    priority: "Medium",
    category: "General",
    dueDate: "",
    house: HOUSES[0],
  });
  const [editError, setEditError] = useState("");

  const [dragOverColumn, setDragOverColumn] = useState(null);
  const feedbackTimeoutRef = useRef(null);

  const todayStr = getTodayDateString();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      setStorageError("");
    } catch (err) {
      console.error("Failed to save tasks to localStorage:", err);
      setStorageError(
        "Storage quota reached or unavailable. Your tasks could not be saved."
      );
    }
  }, [tasks]);

  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  const showFeedback = (message) => {
    setFeedback(message);
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedback("");
      feedbackTimeoutRef.current = null;
    }, 3000);
  };

  const addTask = (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const trimmed = text.trim();
    if (!trimmed) {
      setFormError("Please enter a task title before adding.");
      return;
    }

    const assignedHouse =
      selectedHouse === "Random"
        ? HOUSES[Math.floor(Math.random() * HOUSES.length)]
        : selectedHouse;

    const newTask = {
      id: generateUniqueTaskId(tasks),
      text: trimmed,
      description: description.trim(),
      status: "todo",
      priority,
      category,
      dueDate,
      house: assignedHouse,
      createdAt: new Date().toISOString(),
    };

    setTasks((prev) => [newTask, ...prev]);
    setText("");
    setDescription("");
    setPriority("Medium");
    setCategory("General");
    setDueDate("");
    setSelectedHouse("Random");
    setFormError("");
    showFeedback(`Added "${trimmed}" to To Do.`);
  };

  const moveTask = (id, status) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status } : t))
    );
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (editingTaskId === id) {
      setEditingTaskId(null);
      setEditError("");
    }
  };

  const clearCompletedTasks = () => {
    const doneCount = tasks.filter((t) => t.status === "done").length;
    if (doneCount === 0) return;
    setTasks((prev) => prev.filter((t) => t.status !== "done"));
    showFeedback(
      `Cleared ${doneCount} completed task${doneCount === 1 ? "" : "s"}.`
    );
  };

  const startEditing = (task) => {
    setEditingTaskId(task.id);
    setEditForm({
      text: task.text,
      description: task.description || "",
      priority: task.priority || "Medium",
      category: task.category || "General",
      dueDate: task.dueDate || "",
      house: task.house || HOUSES[0],
    });
    setEditError("");
  };

  const cancelEditing = () => {
    setEditingTaskId(null);
    setEditError("");
  };

  const saveEdit = (e, id) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmed = editForm.text.trim();
    if (!trimmed) {
      setEditError("Task title cannot be empty.");
      return;
    }

    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? {
              ...task,
              text: trimmed,
              description: editForm.description.trim(),
              priority: editForm.priority,
              category: editForm.category,
              dueDate: editForm.dueDate,
              house: editForm.house,
            }
          : task
      )
    );
    setEditingTaskId(null);
    setEditError("");
    showFeedback(`Updated "${trimmed}".`);
  };

  const onDragStart = (e, taskId) => {
    try {
      e.dataTransfer.setData("text/plain", String(taskId));
      e.dataTransfer.effectAllowed = "move";
    } catch {
      // Ignore drag API issues in constrained test environments
    }
  };

  const onDragOver = (e, status) => {
    e.preventDefault();
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const onDragLeave = () => {
    setDragOverColumn(null);
  };

  const onDrop = (e, targetStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    try {
      const draggedId = e.dataTransfer.getData("text/plain");
      if (!draggedId) return;
      setTasks((prev) =>
        prev.map((t) =>
          String(t.id) === draggedId && t.status !== targetStatus
            ? { ...t, status: targetStatus }
            : t
        )
      );
    } catch {
      // Ignore malformed drop payloads
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setHouseFilter("All");
    setSortBy("newest");
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    priorityFilter !== "All" ||
    categoryFilter !== "All" ||
    houseFilter !== "All";

  const visibleTasks = useMemo(
    () =>
      filterAndSortTasks(tasks, {
        searchQuery,
        priorityFilter,
        categoryFilter,
        houseFilter,
        sortBy,
      }),
    [tasks, searchQuery, priorityFilter, categoryFilter, houseFilter, sortBy]
  );

  const totalTasks = tasks.length;
  const inProgressCount = tasks.filter((t) => t.status === "progress").length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t, todayStr)).length;
  const completionPct =
    totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  const availableCategories = useMemo(() => {
    const custom = tasks
      .map((t) => t.category)
      .filter((c) => c && !CATEGORIES.includes(c));
    return [...CATEGORIES, ...new Set(custom)];
  }, [tasks]);

  const renderTaskCard = (task, status) => {
    const isEditing = editingTaskId === task.id;
    const overdue = isTaskOverdue(task, todayStr);
    const dueToday = isTaskDueToday(task, todayStr);

    if (isEditing) {
      return (
        <form
          key={task.id}
          className="hp-card hp-card-editing"
          style={{ borderLeft: `6px solid ${HOUSE_COLORS[editForm.house]}` }}
          onSubmit={(e) => saveEdit(e, task.id)}
        >
          {editError && <div className="hp-inline-error">{editError}</div>}

          <label className="hp-sr-only" htmlFor={`edit-title-${task.id}`}>
            Edit task title
          </label>
          <input
            id={`edit-title-${task.id}`}
            type="text"
            className="hp-edit-input"
            value={editForm.text}
            onChange={(e) => {
              setEditForm((prev) => ({ ...prev, text: e.target.value }));
              setEditError("");
            }}
            placeholder="Task title..."
          />

          <label className="hp-sr-only" htmlFor={`edit-desc-${task.id}`}>
            Edit task notes
          </label>
          <textarea
            id={`edit-desc-${task.id}`}
            className="hp-edit-textarea"
            rows={2}
            value={editForm.description}
            onChange={(e) =>
              setEditForm((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Notes / description (optional)"
          />

          <div className="hp-edit-grid">
            <select
              aria-label="Edit priority"
              value={editForm.priority}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, priority: e.target.value }))
              }
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Edit category"
              value={editForm.category}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, category: e.target.value }))
              }
            >
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Edit due date"
              value={editForm.dueDate}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, dueDate: e.target.value }))
              }
            />

            <select
              aria-label="Edit house"
              value={editForm.house}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, house: e.target.value }))
              }
            >
              {HOUSES.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          <div className="actions hp-edit-actions">
            <button type="submit" className="hp-save-btn">
              Save
            </button>
            <button
              type="button"
              className="hp-cancel-btn"
              onClick={cancelEditing}
            >
              Cancel
            </button>
          </div>
        </form>
      );
    }

    return (
      <div
        key={task.id}
        className={`hp-card ${status === "done" ? "is-done" : ""} ${
          overdue ? "is-overdue" : ""
        }`}
        style={{ borderLeft: `6px solid ${HOUSE_COLORS[task.house]}` }}
        draggable
        onDragStart={(e) => onDragStart(e, task.id)}
      >
        <div className="hp-card-top">
          <p className="hp-card-title">{task.text}</p>
          <span
            className={`hp-priority-pill priority-${(
              task.priority || "Medium"
            ).toLowerCase()}`}
          >
            {task.priority}
          </span>
        </div>

        {task.description && (
          <p className="hp-card-description">{task.description}</p>
        )}

        <div className="hp-card-meta">
          <span className="house">{task.house}</span>
          <span className="hp-category-tag">{task.category}</span>
          {task.dueDate && (
            <span
              className={`hp-due-badge ${
                overdue ? "due-overdue" : dueToday ? "due-today" : ""
              }`}
            >
              {overdue
                ? `Overdue · ${formatDueDate(task.dueDate)}`
                : dueToday
                ? "Due Today"
                : `Due ${formatDueDate(task.dueDate)}`}
            </span>
          )}
        </div>

        <div className="actions">
          {status !== "todo" && (
            <button
              type="button"
              onClick={() => moveTask(task.id, "todo")}
              title="Move to To Do"
              aria-label={`Move ${task.text} to To Do`}
            >
              ⬅
            </button>
          )}
          {status !== "progress" && (
            <button
              type="button"
              onClick={() => moveTask(task.id, "progress")}
              title="Move to In Progress"
              aria-label={`Move ${task.text} to In Progress`}
            >
              🪄
            </button>
          )}
          {status !== "done" && (
            <button
              type="button"
              onClick={() => moveTask(task.id, "done")}
              title="Mark as Done"
              aria-label={`Mark ${task.text} as Done`}
            >
              ✔
            </button>
          )}
          <button
            type="button"
            className="hp-edit-btn"
            onClick={() => startEditing(task)}
            title="Edit task"
            aria-label={`Edit ${task.text}`}
          >
            ✏️
          </button>
          <button
            type="button"
            className="delete"
            onClick={() => deleteTask(task.id)}
            title="Delete task"
            aria-label={`Delete ${task.text}`}
          >
            ✖
          </button>
        </div>
      </div>
    );
  };

  const renderColumn = (title, status) => {
    const columnTasks = visibleTasks.filter((t) => t.status === status);
    const isDragOver = dragOverColumn === status;

    return (
      <div
        className={`hp-column ${isDragOver ? "is-drag-over" : ""}`}
        onDragOver={(e) => onDragOver(e, status)}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, status)}
      >
        <div className="hp-column-header">
          <h3>{title}</h3>
          <span className="hp-column-count">{columnTasks.length}</span>
        </div>

        {columnTasks.length === 0 ? (
          <div className="hp-column-empty">
            {hasActiveFilters
              ? "No matching tasks"
              : status === "todo"
              ? "No tasks waiting"
              : status === "progress"
              ? "Nothing in progress"
              : "No completed tasks yet"}
          </div>
        ) : (
          columnTasks.map((task) => renderTaskCard(task, status))
        )}
      </div>
    );
  };

  return (
    <div className="hp-board">
      <div className="hp-board-header">
        <div>
          <h2>🪄 Wizard Tasks Board</h2>
          <p className="hp-subtitle">
            Organize tasks by priority, subject, and due date
          </p>
        </div>
        {doneCount > 0 && (
          <button
            type="button"
            className="hp-clear-done-btn"
            onClick={clearCompletedTasks}
          >
            Clear Completed ({doneCount})
          </button>
        )}
      </div>

      {/* Summary Metrics */}
      <div className="hp-metrics-row">
        <div className="metric-card">
          <span className="metric-label">Total Tasks</span>
          <span className="metric-value">{totalTasks}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">In Progress</span>
          <span className="metric-value">{inProgressCount}</span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Completed</span>
          <span className="metric-value">
            {doneCount} / {totalTasks}
          </span>
        </div>
        <div className="metric-card">
          <span className="metric-label">Overdue</span>
          <span
            className={`metric-value ${
              overdueCount > 0 ? "metric-danger" : ""
            }`}
          >
            {overdueCount}
          </span>
        </div>
      </div>

      {/* Overall Completion Bar */}
      <div className="hp-progress-wrap" aria-label="Task completion progress">
        <div className="hp-progress-meta">
          <span>Overall Completion</span>
          <span>{completionPct}%</span>
        </div>
        <div className="hp-progress-track">
          <div
            className="hp-progress-fill"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Alerts */}
      {storageError && <div className="hp-error-banner">{storageError}</div>}
      {feedback && <div className="hp-success-banner">{feedback}</div>}

      {/* Add Task Form */}
      <form className="hp-add-card" onSubmit={addTask}>
        <div className="add-task hp-add-main-row">
          <input
            type="text"
            aria-label="New task title"
            placeholder="Write your magical task..."
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (formError) setFormError("");
            }}
          />
          <button
            type="button"
            className="hp-toggle-details-btn"
            onClick={() => setShowDetails((prev) => !prev)}
            aria-expanded={showDetails}
          >
            {showDetails ? "Hide Details" : "More Details"}
          </button>
          <button type="submit" className="hp-submit-btn">
            Cast Spell ✨
          </button>
        </div>

        {formError && <div className="hp-inline-error">{formError}</div>}

        {showDetails && (
          <div className="hp-add-details">
            <div className="hp-form-field">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="hp-form-field">
              <label htmlFor="task-category">Category</label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="hp-form-field">
              <label htmlFor="task-due-date">Due Date</label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="hp-form-field">
              <label htmlFor="task-house">House</label>
              <select
                id="task-house"
                value={selectedHouse}
                onChange={(e) => setSelectedHouse(e.target.value)}
              >
                <option value="Random">Random House</option>
                {HOUSES.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div className="hp-form-field hp-form-field-wide">
              <label htmlFor="task-description">Notes (Optional)</label>
              <textarea
                id="task-description"
                rows={2}
                placeholder="Add details, links, or subtasks..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
        )}
      </form>

      {/* Filter & Sort Toolbar */}
      <div className="hp-toolbar">
        <input
          type="search"
          className="hp-search-input"
          aria-label="Search tasks"
          placeholder="Search tasks..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          {availableCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by house"
          value={houseFilter}
          onChange={(e) => setHouseFilter(e.target.value)}
        >
          <option value="All">All Houses</option>
          {HOUSES.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort tasks"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="newest">Sort: Newest</option>
          <option value="priority">Sort: Priority</option>
          <option value="dueDate">Sort: Due Date</option>
          <option value="title">Sort: Title (A–Z)</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="hp-reset-filters-btn"
            onClick={resetFilters}
          >
            Reset
          </button>
        )}
      </div>

      <div className="hp-grid">
        {renderColumn("📜 To Do", "todo")}
        {renderColumn("⚡ In Progress", "progress")}
        {renderColumn("🏆 Done", "done")}
      </div>
    </div>
  );
}

export default TodoBoard;
