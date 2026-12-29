import { useState, useEffect } from "react";

const houses = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];

const houseColors = {
  Gryffindor: "#7f1d1d",
  Slytherin: "#14532d",
  Ravenclaw: "#1e3a8a",
  Hufflepuff: "#92400e",
};

const priorityColors = {
  High: "#dc2626",
  Medium: "#d97706",
  Low: "#16a34a",
};

function TodoBoard() {
  const [tasks, setTasks] = useState(
    JSON.parse(localStorage.getItem("hp_tasks")) || []
  );
  const [text, setText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    localStorage.setItem("hp_tasks", JSON.stringify(tasks));
  }, [tasks]);

  const addTask = () => {
    if (!text.trim()) return;

    const randomHouse =
      houses[Math.floor(Math.random() * houses.length)];

    setTasks([
      ...tasks,
      {
        id: Date.now(),
        text,
        status: "todo",
        house: randomHouse,
        priority,
        dueDate,
      },
    ]);
    setText("");
    setPriority("Medium");
    setDueDate("");
  };

  const moveTask = (id, status) => {
    setTasks(tasks.map(t => (t.id === id ? { ...t, status } : t)));
  };

  const deleteTask = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const getDeadlineInfo = (dateString, status) => {
    if (!dateString || status === "done") return null;
    const today = new Date().toISOString().split("T")[0];
    if (dateString < today) return { label: `Overdue (${dateString})`, color: "#dc2626" };
    if (dateString === today) return { label: "Due Today!", color: "#d97706" };
    return { label: `Due: ${dateString}`, color: "#475569" };
  };

  const renderColumn = (title, status) => (
    <div className="hp-column">
      <h3>{title}</h3>

      {tasks
        .filter(t => t.status === status)
        .map(task => {
          const deadline = getDeadlineInfo(task.dueDate, status);
          const taskPriority = task.priority || "Medium";

          return (
            <div
              key={task.id}
              className="hp-card"
              style={{ borderLeft: `6px solid ${houseColors[task.house]}` }}
            >
              <p>{task.text}</p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center", marginBottom: "8px" }}>
                <span className="house">{task.house}</span>

                <span
                  style={{
                    background: priorityColors[taskPriority],
                    color: "#fff",
                    padding: "2px 8px",
                    borderRadius: "12px",
                    fontSize: "12px",
                    fontWeight: "bold",
                  }}
                >
                  {taskPriority}
                </span>

                {deadline && (
                  <span
                    style={{
                      color: deadline.color,
                      fontSize: "12px",
                      fontWeight: "600",
                    }}
                  >
                    ⏰ {deadline.label}
                  </span>
                )}
              </div>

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

      <div className="add-task">
        <input
          placeholder="Write your magical task..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <select
          value={priority}
          onChange={e => setPriority(e.target.value)}
        >
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <input
          type="date"
          value={dueDate}
          onChange={e => setDueDate(e.target.value)}
        />
        <button onClick={addTask}>Cast Spell ✨</button>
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