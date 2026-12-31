// import { useState, useEffect, useMemo } from "react";

// const initialData = {
//   todo: [],
//   progress: [],
//   done: []
// };

// function TodoBoard() {
//   const [tasks, setTasks] = useState(
//     JSON.parse(localStorage.getItem("tasks")) || initialData
//   );
//   const [newTask, setNewTask] = useState("");

//   useEffect(() => {
//     localStorage.setItem("tasks", JSON.stringify(tasks));
//   }, [tasks]);

//   const addTask = () => {
//     if (!newTask.trim()) return;
//     setTasks({
//       ...tasks,
//       todo: [...tasks.todo, { id: Date.now(), text: newTask }]
//     });
//     setNewTask("");
//   };

//   const onDragStart = (e, task, from) => {
//     e.dataTransfer.setData(
//       "task",
//       JSON.stringify({ task, from })
//     );
//   };

//   const onDrop = (e, to) => {
//     const { task, from } = JSON.parse(
//       e.dataTransfer.getData("task")
//     );

//     if (from === to) return;

//     setTasks({
//       ...tasks,
//       [from]: tasks[from].filter(t => t.id !== task.id),
//       [to]: [...tasks[to], task]
//     });
//   };

//   const allowDrop = (e) => e.preventDefault();

//   const renderColumn = (title, key, color) => (
//     <div
//       className="kanban-column"
//       onDrop={(e) => onDrop(e, key)}
//       onDragOver={allowDrop}
//     >
//       <div className="kanban-header" style={{ background: color }}>
//         {title}
//       </div>

//       {tasks[key].map(task => (
//         <div
//           key={task.id}
//           className="kanban-task"
//           draggable
//           onDragStart={(e) => onDragStart(e, task, key)}
//         >
//           {task.text}
//         </div>
//       ))}
//     </div>
//   );

//   return (
//     <div className="todo-wrapper">
//       <h2>Task Board</h2>

//       <div className="todo-input">
//         <input
//           placeholder="Add new task..."
//           value={newTask}
//           onChange={(e) => setNewTask(e.target.value)}
//         />
//         <button onClick={addTask}>Add</button>
//       </div>

//       <div className="kanban-board">
//         {renderColumn("To Do", "todo", "#64748b")}
//         {renderColumn("In Progress", "progress", "#3b82f6")}
//         {renderColumn("Done", "done", "#22c55e")}
//       </div>
//     </div>
//   );
// }

// export default TodoBoard;


import { useState, useEffect, useMemo } from "react";

const houses = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];

const houseColors = {
  Gryffindor: "#7f1d1d",
  Slytherin: "#14532d",
  Ravenclaw: "#1e3a8a",
  Hufflepuff: "#92400e",
};

const PRIORITY_RANK = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDeadlineInfo(dueDate, todayStr = getTodayDateString()) {
  if (!dueDate) return null;
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const [dy, dm, dd] = dueDate.split("-").map(Number);
  if (!dy || !dm || !dd) return null;

  const todayMs = Date.UTC(ty, tm - 1, td);
  const dueMs = Date.UTC(dy, dm - 1, dd);
  const diffDays = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { urgency: "overdue", label: "Overdue", diffDays };
  }
  if (diffDays === 0) {
    return { urgency: "today", label: "Due Today", diffDays };
  }
  if (diffDays <= 2) {
    return {
      urgency: "soon",
      label: diffDays === 1 ? "Due Tomorrow" : `Due in ${diffDays} days`,
      diffDays,
    };
  }
  return { urgency: "upcoming", label: `Due ${dueDate}`, diffDays };
}

function loadInitialTasks() {
  try {
    const raw = JSON.parse(localStorage.getItem("hp_tasks"));
    if (!Array.isArray(raw)) return [];
    return raw.map((t) => ({
      ...t,
      priority: PRIORITY_RANK[t.priority] !== undefined ? t.priority : "Medium",
      dueDate: typeof t.dueDate === "string" ? t.dueDate : "",
    }));
  } catch {
    return [];
  }
}

function TodoBoard() {
  const [tasks, setTasks] = useState(loadInitialTasks);
  const [text, setText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");
  const [filterPriority, setFilterPriority] = useState("All");
  const [sortBy, setSortBy] = useState("default");
  const [reminderDismissed, setReminderDismissed] = useState(false);

  useEffect(() => {
    localStorage.setItem("hp_tasks", JSON.stringify(tasks));
  }, [tasks]);

  const upcomingReminders = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "done" && t.dueDate)
        .map((t) => ({ task: t, info: getDeadlineInfo(t.dueDate) }))
        .filter(
          ({ info }) =>
            info &&
            (info.urgency === "overdue" ||
              info.urgency === "today" ||
              info.urgency === "soon")
        )
        .sort((a, b) => a.info.diffDays - b.info.diffDays),
    [tasks]
  );

  useEffect(() => {
    if (
      upcomingReminders.length > 0 &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      const first = upcomingReminders[0];
      try {
        new window.Notification("DeskBuddy Task Reminder", {
          body: `${first.task.text} (${first.info.label})`,
        });
      } catch {
        // Ignore notification errors in restricted environments
      }
    }
  }, [upcomingReminders]);

  const addTask = () => {
    if (!text.trim()) return;

    const randomHouse =
      houses[Math.floor(Math.random() * houses.length)];

    setTasks([
      ...tasks,
      {
        id: Date.now(),
        text: text.trim(),
        status: "todo",
        house: randomHouse,
        priority,
        dueDate,
      },
    ]);
    setText("");
    setPriority("Medium");
    setDueDate("");
    setReminderDismissed(false);
  };

  const moveTask = (id, status) => {
    setTasks(tasks.map(t => (t.id === id ? { ...t, status } : t)));
  };

  const deleteTask = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const getFilteredAndSortedTasks = (status) => {
    const filtered = tasks.filter((t) => {
      if (t.status !== status) return false;
      if (filterPriority !== "All" && t.priority !== filterPriority) {
        return false;
      }
      return true;
    });

    if (sortBy === "priority") {
      return [...filtered].sort((a, b) => {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (diff !== 0) return diff;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return a.dueDate ? -1 : b.dueDate ? 1 : 0;
      });
    }

    if (sortBy === "dueDate") {
      return [...filtered].sort((a, b) => {
        if (a.dueDate && b.dueDate) {
          const dateDiff = a.dueDate.localeCompare(b.dueDate);
          if (dateDiff !== 0) return dateDiff;
        } else if (a.dueDate || b.dueDate) {
          return a.dueDate ? -1 : 1;
        }
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      });
    }

    return filtered;
  };

  const renderColumn = (title, status) => (
    <div className="hp-column">
      <h3>{title}</h3>

      {getFilteredAndSortedTasks(status).map((task) => {
        const deadlineInfo =
          task.status !== "done" ? getDeadlineInfo(task.dueDate) : null;
        const isHighPriority = task.priority === "High";

        return (
          <div
            key={task.id}
            className={`hp-card${isHighPriority ? " hp-card--high" : ""}`}
            style={{ borderLeft: `6px solid ${houseColors[task.house]}` }}
          >
            <div className="hp-card-header">
              <span
                className={`priority-badge priority-${task.priority.toLowerCase()}`}
              >
                {task.priority}
              </span>
              {task.dueDate && (
                <span
                  className={`deadline-badge${
                    deadlineInfo ? ` deadline-${deadlineInfo.urgency}` : ""
                  }`}
                >
                  {deadlineInfo ? deadlineInfo.label : `Due ${task.dueDate}`}
                </span>
              )}
            </div>

            <p>{task.text}</p>
            <span className="house">{task.house}</span>

            <div className="actions">
              {status !== "todo" && (
                <button onClick={() => moveTask(task.id, "todo")}>⬅</button>
              )}
              {status !== "progress" && (
                <button onClick={() => moveTask(task.id, "progress")}>🪄</button>
              )}
              {status !== "done" && (
                <button onClick={() => moveTask(task.id, "done")}>✔</button>
              )}
              <button className="delete" onClick={() => deleteTask(task.id)}>
                ✖
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="hp-board">
      <h2>🪄 Wizard Tasks Board</h2>

      {!reminderDismissed && upcomingReminders.length > 0 && (
        <div
          className="deadline-reminders"
          role="region"
          aria-label="Upcoming deadline reminders"
        >
          <div className="deadline-reminders-header">
            <strong>
              ⏰ Deadline Reminders ({upcomingReminders.length})
            </strong>
            <button
              type="button"
              className="reminder-dismiss"
              onClick={() => setReminderDismissed(true)}
            >
              Dismiss
            </button>
          </div>
          <ul className="deadline-reminders-list">
            {upcomingReminders.map(({ task, info }) => (
              <li key={task.id}>
                <span>{task.text}</span> —{" "}
                <span className={`reminder-tag reminder-${info.urgency}`}>
                  {info.label} ({task.dueDate})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="add-task">
        <input
          placeholder="Write your magical task..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <select
          aria-label="Task Priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <input
          type="date"
          aria-label="Due Date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <button onClick={addTask}>Cast Spell ✨</button>
      </div>

      <div className="todo-controls">
        <label>
          Filter:
          <select
            aria-label="Filter by Priority"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </label>

        <label>
          Sort by:
          <select
            aria-label="Sort Tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">Default Order</option>
            <option value="priority">Priority (High to Low)</option>
            <option value="dueDate">Due Date (Earliest First)</option>
          </select>
        </label>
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
