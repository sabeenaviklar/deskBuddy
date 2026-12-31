import { render, screen, fireEvent, within } from "@testing-library/react";
import TodoBoard, {
  isValidTask,
  normalizeTask,
  generateUniqueTaskId,
  isTaskOverdue,
  isTaskDueToday,
  formatDueDate,
  filterAndSortTasks,
} from "./TodoBoard";

describe("TodoBoard helper functions", () => {
  test("isValidTask validates required task properties", () => {
    expect(isValidTask(null)).toBe(false);
    expect(isValidTask({})).toBe(false);
    expect(isValidTask({ id: 1, text: "   " })).toBe(false);
    expect(isValidTask({ id: 1, text: "Study calculus" })).toBe(true);
  });

  test("normalizeTask populates defaults for legacy tasks", () => {
    const normalized = normalizeTask({
      id: 42,
      text: "  Read chapter 3  ",
      status: "unknown",
      house: "InvalidHouse",
    });

    expect(normalized.id).toBe(42);
    expect(normalized.text).toBe("Read chapter 3");
    expect(normalized.status).toBe("todo");
    expect(normalized.priority).toBe("Medium");
    expect(normalized.category).toBe("General");
    expect(normalized.description).toBe("");
    expect(normalized.dueDate).toBe("");
    expect(normalized.house).toBe("Gryffindor");
  });

  test("generateUniqueTaskId avoids collisions", () => {
    const fixedTime = 1700000000000;
    jest.spyOn(Date, "now").mockReturnValue(fixedTime);

    expect(
      generateUniqueTaskId([{ id: fixedTime }, { id: fixedTime + 1 }])
    ).toBe(fixedTime + 2);

    jest.restoreAllMocks();
  });

  test("isTaskOverdue and isTaskDueToday respect completion status", () => {
    const today = "2026-12-31";
    expect(isTaskOverdue({ status: "todo", dueDate: "2026-12-30" }, today)).toBe(true);
    expect(isTaskOverdue({ status: "done", dueDate: "2026-12-30" }, today)).toBe(false);
    expect(isTaskOverdue({ status: "todo", dueDate: "2026-12-31" }, today)).toBe(false);

    expect(isTaskDueToday({ status: "todo", dueDate: "2026-12-31" }, today)).toBe(true);
    expect(isTaskDueToday({ status: "done", dueDate: "2026-12-31" }, today)).toBe(false);
  });

  test("formatDueDate formats local YYYY-MM-DD dates safely", () => {
    expect(formatDueDate("")).toBe("");
    expect(formatDueDate("2026-01-05")).toBe("Jan 5");
  });

  test("filterAndSortTasks filters by query/priority/category/house and sorts", () => {
    const items = [
      {
        id: 1,
        text: "Alpha task",
        description: "notes",
        priority: "Low",
        category: "Physics",
        house: "Ravenclaw",
        dueDate: "2027-01-10",
        createdAt: "2026-12-01T10:00:00.000Z",
      },
      {
        id: 2,
        text: "Beta task",
        description: "exam prep",
        priority: "High",
        category: "Mathematics",
        house: "Gryffindor",
        dueDate: "2027-01-02",
        createdAt: "2026-12-02T10:00:00.000Z",
      },
      {
        id: 3,
        text: "Gamma task",
        description: "",
        priority: "Medium",
        category: "Mathematics",
        house: "Gryffindor",
        dueDate: "",
        createdAt: "2026-12-03T10:00:00.000Z",
      },
    ];

    expect(
      filterAndSortTasks(items, { searchQuery: "exam" }).map((t) => t.id)
    ).toEqual([2]);
    expect(
      filterAndSortTasks(items, { priorityFilter: "Low" }).map((t) => t.id)
    ).toEqual([1]);
    expect(
      filterAndSortTasks(items, {
        categoryFilter: "Mathematics",
        houseFilter: "Gryffindor",
        sortBy: "priority",
      }).map((t) => t.id)
    ).toEqual([2, 3]);
    expect(
      filterAndSortTasks(items, { sortBy: "dueDate" }).map((t) => t.id)
    ).toEqual([2, 1, 3]);
    expect(
      filterAndSortTasks(items, { sortBy: "title" }).map((t) => t.id)
    ).toEqual([1, 2, 3]);
  });
});

describe("TodoBoard Component", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  test("recovers gracefully from invalid localStorage JSON", () => {
    localStorage.setItem("hp_tasks", JSON.stringify({ broken: true }));
    render(<TodoBoard />);

    expect(screen.getByText(/Wizard Tasks Board/i)).toBeInTheDocument();
    expect(screen.getByText("Total Tasks")).toBeInTheDocument();
  });

  test("loads legacy tasks seamlessly from localStorage", () => {
    localStorage.setItem(
      "hp_tasks",
      JSON.stringify([
        { id: 1, text: "Legacy potion essay", status: "progress", house: "Slytherin" },
      ])
    );

    render(<TodoBoard />);
    const titleEl = screen.getByText("Legacy potion essay");
    const card = titleEl.closest(".hp-card");
    expect(card).not.toBeNull();
    expect(within(card).getByText("Slytherin")).toBeInTheDocument();
    expect(within(card).getByText("General")).toBeInTheDocument();
    expect(within(card).getByText("Medium")).toBeInTheDocument();
  });

  test("handles storage quota errors gracefully", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    render(<TodoBoard />);
    expect(
      screen.getByText(/Storage quota reached or unavailable/i)
    ).toBeInTheDocument();
  });

  test("validates empty task title on submit", () => {
    render(<TodoBoard />);
    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    expect(
      screen.getByText(/Please enter a task title before adding/i)
    ).toBeInTheDocument();
  });

  test("adds a task with priority, category, due date, house, and notes", () => {
    render(<TodoBoard />);

    fireEvent.change(screen.getByLabelText("New task title"), {
      target: { value: "Complete lab report" },
    });
    fireEvent.click(screen.getByRole("button", { name: /More Details/i }));

    fireEvent.change(screen.getByLabelText("Priority"), {
      target: { value: "High" },
    });
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Physics" },
    });
    fireEvent.change(screen.getByLabelText("House"), {
      target: { value: "Ravenclaw" },
    });
    fireEvent.change(screen.getByLabelText("Due Date"), {
      target: { value: "2027-02-14" },
    });
    fireEvent.change(screen.getByLabelText(/Notes/i), {
      target: { value: "Include error analysis" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    expect(screen.getByText("Complete lab report")).toBeInTheDocument();
    expect(screen.getByText("Include error analysis")).toBeInTheDocument();
    expect(screen.getByText("Due Feb 14")).toBeInTheDocument();
    expect(screen.getAllByText("High").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Physics").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ravenclaw").length).toBeGreaterThan(0);
  });

  test("moves, edits, filters, deletes, and clears completed tasks", () => {
    render(<TodoBoard />);

    // Add two tasks
    const input = screen.getByLabelText("New task title");
    fireEvent.change(input, { target: { value: "Math homework" } });
    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    fireEvent.change(input, { target: { value: "History reading" } });
    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    // Edit "Math homework"
    fireEvent.click(screen.getByRole("button", { name: "Edit Math homework" }));
    fireEvent.change(screen.getByLabelText("Edit task title"), {
      target: { value: "Linear algebra homework" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Linear algebra homework")).toBeInTheDocument();

    // Filter with search
    fireEvent.change(screen.getByLabelText("Search tasks"), {
      target: { value: "algebra" },
    });
    expect(screen.getByText("Linear algebra homework")).toBeInTheDocument();
    expect(screen.queryByText("History reading")).not.toBeInTheDocument();

    // Reset filter
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("History reading")).toBeInTheDocument();

    // Move "Linear algebra homework" to Done and clear completed
    fireEvent.click(
      screen.getByRole("button", { name: "Mark Linear algebra homework as Done" })
    );
    expect(screen.getByText("50%")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Clear Completed \(1\)/i })
    );
    expect(screen.queryByText("Linear algebra homework")).not.toBeInTheDocument();

    // Delete remaining task
    fireEvent.click(screen.getByRole("button", { name: "Delete History reading" }));
    expect(screen.queryByText("History reading")).not.toBeInTheDocument();
  });

  test("validates empty title while editing a task", () => {
    render(<TodoBoard />);

    fireEvent.change(screen.getByLabelText("New task title"), {
      target: { value: "Prepare presentation" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Cast Spell/i }));

    fireEvent.click(screen.getByRole("button", { name: "Edit Prepare presentation" }));
    fireEvent.change(screen.getByLabelText("Edit task title"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText(/Task title cannot be empty/i)).toBeInTheDocument();
  });
});
