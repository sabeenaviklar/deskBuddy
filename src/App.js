
import { useState, useEffect } from "react";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import "./App.css";

function App() {
  const [page, setPage] = useState("login");

  const [user, setUser] = useState(() => {
    return JSON.parse(localStorage.getItem("user"));
  });

  const validThemes = ["beige", "lavender", "pink", "dark"];

  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("theme");
    return validThemes.includes(savedTheme) ? savedTheme : "beige";
  });

  const darkMode = theme === "dark";

  // Keep compatibility with Login and Signup components.
  const setDarkMode = (value) => {
    setTheme((currentTheme) => {
      const currentDarkMode = currentTheme === "dark";

      const nextDarkMode =
        typeof value === "function"
          ? value(currentDarkMode)
          : value;

      return nextDarkMode ? "dark" : "beige";
    });
  };

  useEffect(() => {
    document.body.classList.toggle("dark", darkMode);
    document.body.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme, darkMode]);

  if (user) {
    return (
      <Dashboard
        setUser={setUser}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        theme={theme}
        setTheme={setTheme}
      />
    );
  }

  return page === "login" ? (
    <Login
      setPage={setPage}
      setUser={setUser}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    />
  ) : (
    <Signup
      setPage={setPage}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    />
  );
}

export default App;
