import { render, screen, fireEvent } from "@testing-library/react";
import Contact from "./Contact";

describe("Contact form accessibility and validation", () => {
  test("associates all form labels with their corresponding controls", () => {
    render(<Contact />);

    const nameInput = screen.getByLabelText("Name");
    const emailInput = screen.getByLabelText("Email");
    const messageInput = screen.getByLabelText("Message");

    expect(nameInput).toHaveAttribute("id", "contact-name");
    expect(nameInput).toHaveAttribute("autocomplete", "name");
    expect(emailInput).toHaveAttribute("id", "contact-email");
    expect(emailInput).toHaveAttribute("autocomplete", "email");
    expect(messageInput).toHaveAttribute("id", "contact-message");

    expect(nameInput).toHaveAttribute("aria-invalid", "false");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
    expect(messageInput).toHaveAttribute("aria-invalid", "false");
  });

  test("sets aria-invalid and aria-describedby on invalid fields and clears them when fixed", () => {
    render(<Contact />);

    const nameInput = screen.getByLabelText("Name");
    const emailInput = screen.getByLabelText("Email");
    const messageInput = screen.getByLabelText("Message");

    fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));

    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(nameInput).toHaveAttribute("aria-describedby", "contact-name-error");
    expect(screen.getByText("Name is required")).toHaveAttribute(
      "id",
      "contact-name-error"
    );

    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-describedby", "contact-email-error");
    expect(screen.getByText("Email is required")).toHaveAttribute(
      "id",
      "contact-email-error"
    );

    expect(messageInput).toHaveAttribute("aria-invalid", "true");
    expect(messageInput).toHaveAttribute(
      "aria-describedby",
      "contact-message-error"
    );
    expect(screen.getByText("Message cannot be empty")).toHaveAttribute(
      "id",
      "contact-message-error"
    );

    // Fix fields and submit
    fireEvent.change(nameInput, { target: { value: "Alex" } });
    fireEvent.change(emailInput, { target: { value: "alex@example.com" } });
    fireEvent.change(messageInput, { target: { value: "Hello DeskBuddy!" } });

    expect(nameInput).toHaveAttribute("aria-invalid", "false");
    expect(nameInput).not.toHaveAttribute("aria-describedby");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
    expect(emailInput).not.toHaveAttribute("aria-describedby");
    expect(messageInput).toHaveAttribute("aria-invalid", "false");
    expect(messageInput).not.toHaveAttribute("aria-describedby");

    fireEvent.click(screen.getByRole("button", { name: /Send Message/i }));
    expect(screen.getByText("Message sent successfully!")).toBeInTheDocument();
  });
});
