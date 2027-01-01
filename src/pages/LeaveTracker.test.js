import { render, screen, fireEvent } from "@testing-library/react";
import LeaveTracker from "./LeaveTracker";

describe("LeaveTracker edit/delete", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  test("adds a leave record and persists it to localStorage", () => {
    render(<LeaveTracker />);

    fireEvent.click(screen.getByText("3"));
    fireEvent.change(screen.getByPlaceholderText("Reason"), {
      target: { value: "Sick leave" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const saved = JSON.parse(localStorage.getItem("leaveData"));
    expect(saved).toEqual([{ date: expect.stringMatching(/-3$/), reason: "Sick leave" }]);
    expect(screen.getByText(/Leaves Taken/i)).toHaveTextContent("1");
  });

  test("opens edit mode with saved reason when selecting an existing leave date", () => {
    localStorage.setItem(
      "leaveData",
      JSON.stringify([{ date: "2027-1-3", reason: "Sick leave" }])
    );

    render(<LeaveTracker />);
    fireEvent.click(screen.getByText("3"));

    expect(screen.getByText("Edit Leave")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Reason")).toHaveValue("Sick leave");
  });

  test("updates the reason of an existing record without affecting others", () => {
    localStorage.setItem(
      "leaveData",
      JSON.stringify([
        { date: "2027-1-3", reason: "Sick leave" },
        { date: "2027-1-5", reason: "Vacation" },
      ])
    );

    render(<LeaveTracker />);
    fireEvent.click(screen.getByText("3"));
    fireEvent.change(screen.getByPlaceholderText("Reason"), {
      target: { value: "Doctor appointment" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const saved = JSON.parse(localStorage.getItem("leaveData"));
    expect(saved).toHaveLength(2);
    expect(saved[0]).toEqual({ date: "2027-1-3", reason: "Doctor appointment" });
    expect(saved[1]).toEqual({ date: "2027-1-5", reason: "Vacation" });
  });

  test("deletes a record after confirmation and updates statistics", () => {
    localStorage.setItem(
      "leaveData",
      JSON.stringify([
        { date: "2027-1-3", reason: "Sick leave" },
        { date: "2027-1-5", reason: "Vacation" },
      ])
    );

    render(<LeaveTracker />);

    // Precondition: 2 leaves
    expect(screen.getByText(/Leaves Taken/i)).toHaveTextContent("2");

    fireEvent.click(screen.getByText("3"));

    // First click arms the confirmation, record must still exist
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(JSON.parse(localStorage.getItem("leaveData"))).toHaveLength(2);

    // Second click confirms
    fireEvent.click(screen.getByRole("button", { name: /Confirm Delete/i }));

    const saved = JSON.parse(localStorage.getItem("leaveData"));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toEqual({ date: "2027-1-5", reason: "Vacation" });
    expect(screen.getByText(/Leaves Taken/i)).toHaveTextContent("1");
  });

  test("shows saved leaves list and persists changes across remount", () => {
    localStorage.setItem(
      "leaveData",
      JSON.stringify([{ date: "2027-1-3", reason: "Sick leave" }])
    );

    const { unmount } = render(<LeaveTracker />);
    expect(screen.getByText("Saved Leaves")).toBeInTheDocument();
    expect(screen.getByText("Sick leave")).toBeInTheDocument();

    fireEvent.click(screen.getByText("3"));
    fireEvent.change(screen.getByPlaceholderText("Reason"), {
      target: { value: "Family event" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    unmount();

    // Remount — change must persist via localStorage
    render(<LeaveTracker />);
    expect(screen.getByText("Family event")).toBeInTheDocument();
  });
});
