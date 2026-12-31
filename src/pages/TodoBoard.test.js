import { render, screen, fireEvent } from "@testing-library/react";
import TodoBoard from "./TodoBoard";

function formatOffsetDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

describe("TodoBoard priorities and deadline reminders", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  test("adds a task with priority and due date, highlights high priority, and persists", () => {
    const tomorrow = formatOffsetDate(1);
    render(<TodoBoard />);

    fireEvent.change(screen.getByPlaceholderText(/Write your magical task/i), {
      target: { value: "Finish Potions Essay" },
    });
    fireEvent.change(screen.getByLabelText("Task Priority"), {
      target: { value: "High" },
    });
    fireEvent.change(screen.getByLabelText("Due Date"), {
      target: { value: tomorrow },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    const cardText = screen.getByText("Finish Potions Essay", { selector: "p" });
    const card = cardText.closest(".hp-card");
    expect(card).toHaveClass("hp-card--high");
    expect(card).toHaveTextContent("High");
    expect(card).toHaveTextContent("Due Tomorrow");

    const saved = JSON.parse(localStorage.getItem("hp_tasks"));
    expect(saved).toHaveLength(1);
    expect(saved[0].priority).toBe("High");
    expect(saved[0].dueDate).toBe(tomorrow);
  });

  test("filters and sorts tasks by priority and due date", () => {
    const d1 = formatOffsetDate(3);
    const d2 = formatOffsetDate(5);
    localStorage.setItem(
      "hp_tasks",
      JSON.stringify([
        { id: 1, text: "Low later", status: "todo", house: "Hufflepuff", priority: "Low", dueDate: d2 },
        { id: 2, text: "High soon", status: "todo", house: "Gryffindor", priority: "High", dueDate: d1 },
        { id: 3, text: "Medium no date", status: "todo", house: "Ravenclaw", priority: "Medium", dueDate: "" },
      ])
    );

    render(<TodoBoard />);

    // Filter by High
    fireEvent.change(screen.getByLabelText("Filter by Priority"), {
      target: { value: "High" },
    });
    expect(screen.getByText("High soon")).toBeInTheDocument();
    expect(screen.queryByText("Low later")).not.toBeInTheDocument();

    // Reset filter and sort by Priority
    fireEvent.change(screen.getByLabelText("Filter by Priority"), {
      target: { value: "All" },
    });
    fireEvent.change(screen.getByLabelText("Sort Tasks"), {
      target: { value: "priority" },
    });

    const cardsByPriority = Array.from(document.querySelectorAll(".hp-card p")).map(
      (el) => el.textContent
    );
    expect(cardsByPriority).toEqual(["High soon", "Medium no date", "Low later"]);

    // Sort by Due Date (earliest first, no date last)
    fireEvent.change(screen.getByLabelText("Sort Tasks"), {
      target: { value: "dueDate" },
    });
    const cardsByDate = Array.from(document.querySelectorAll(".hp-card p")).map(
      (el) => el.textContent
    );
    expect(cardsByDate).toEqual(["High soon", "Low later", "Medium no date"]);
  });

  test("displays upcoming deadline reminders for active tasks and excludes done tasks", () => {
    const today = formatOffsetDate(0);
    const nextWeek = formatOffsetDate(7);
    localStorage.setItem(
      "hp_tasks",
      JSON.stringify([
        { id: 1, text: "Submit Lab", status: "todo", house: "Ravenclaw", priority: "High", dueDate: today },
        { id: 2, text: "Already Done", status: "done", house: "Gryffindor", priority: "High", dueDate: today },
        { id: 3, text: "Far Away Task", status: "todo", house: "Slytherin", priority: "Low", dueDate: nextWeek },
      ])
    );

    render(<TodoBoard />);

    const region = screen.getByRole("region", {
      name: /Upcoming deadline reminders/i,
    });
    expect(region).toHaveTextContent("Submit Lab");
    expect(region).toHaveTextContent("Due Today");
    expect(region).not.toHaveTextContent("Already Done");
    expect(region).not.toHaveTextContent("Far Away Task");
  });
});
