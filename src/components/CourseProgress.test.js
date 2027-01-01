import { render } from "@testing-library/react";
import CourseProgress from "./CourseProgress";

const completedTask = (id) => ({
  id,
  task: `Lesson ${id}`,
  status: "Completed",
  deadline: "2027-01-10",
  progress: 100,
});

const summary = (course) =>
  JSON.parse(localStorage.getItem(`course_${course}_summary`));

beforeEach(() => {
  localStorage.clear();
});

test("completed lessons never exceed the course total", () => {
  localStorage.setItem(
    "course_PPS",
    JSON.stringify([1, 2, 3, 4, 5, 6, 7].map(completedTask))
  );

  render(<CourseProgress course="PPS" goBack={() => {}} />);

  expect(summary("PPS")).toEqual({
    completedLessons: 6,
    totalLessons: 6,
    progress: 100,
  });
});

test("a partially finished course keeps its real count", () => {
  localStorage.setItem(
    "course_PPS",
    JSON.stringify([1, 2, 3].map(completedTask))
  );

  render(<CourseProgress course="PPS" goBack={() => {}} />);

  expect(summary("PPS")).toEqual({
    completedLessons: 3,
    totalLessons: 6,
    progress: 50,
  });
});
