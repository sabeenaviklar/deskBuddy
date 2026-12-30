import { render, screen, fireEvent } from "@testing-library/react";
import LeaveTracker from "./LeaveTracker";

describe("LeaveTracker working days validation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  test("accepts valid positive integer working days and persists it", () => {
    localStorage.setItem(
      "leaveData",
      JSON.stringify([{ date: "2026-1-10", reason: "Sick" }])
    );

    render(<LeaveTracker />);

    const input = screen.getByLabelText(/Total Working Days/i);
    fireEvent.change(input, { target: { value: "50" } });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("2%")).toBeInTheDocument();
    expect(screen.getByText(/Leaves Taken:/i)).toHaveTextContent(
      "Leaves Taken: 1 / 50"
    );
    expect(localStorage.getItem("workingDays")).toBe("50");
  });

  test.each(["-20", "0", "12.5", ""])(
    "rejects invalid working days input (%p) without corrupting stats or localStorage",
    (invalidValue) => {
      localStorage.setItem("workingDays", "100");
      localStorage.setItem(
        "leaveData",
        JSON.stringify([{ date: "2026-1-10", reason: "Personal" }])
      );

      render(<LeaveTracker />);

      const input = screen.getByLabelText(/Total Working Days/i);
      fireEvent.change(input, { target: { value: invalidValue } });

      expect(screen.getByRole("alert")).toHaveTextContent(
        /positive whole number/i
      );
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByText("1%")).toBeInTheDocument();
      expect(screen.getByText(/Leaves Taken:/i)).toHaveTextContent(
        "Leaves Taken: 1 / 100"
      );
      expect(localStorage.getItem("workingDays")).toBe("100");
    }
  );

  test("persists valid working days across remount and recovers from invalid stored values", () => {
    localStorage.setItem("workingDays", "80");
    const { unmount } = render(<LeaveTracker />);

    expect(screen.getByLabelText(/Total Working Days/i)).toHaveValue(80);
    unmount();

    for (const invalidSaved of ["-15", "0", "25.5", "not-a-number"]) {
      localStorage.setItem("workingDays", invalidSaved);
      const view = render(<LeaveTracker />);
      expect(screen.getByLabelText(/Total Working Days/i)).toHaveValue(200);
      expect(localStorage.getItem("workingDays")).toBe("200");
      view.unmount();
    }
  });
});
