import { useState, useEffect } from "react";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import "./App.css";
import {
  readStoredObject,
  readStoredText,
  writeStoredText,
} from "./utils/storage";

function App() {
  const [page, setPage] = useState("login");
  const [user, setUser] = useState(() => readStoredObject("user"));

  const [darkMode, setDarkMode] = useState(
    () => readStoredText("theme") === "dark"
  );

  useEffect(() => {
    if (darkMode) {
      document.body.classList.add("dark");
      writeStoredText("theme", "dark");
    } else {
      document.body.classList.remove("dark");
      writeStoredText("theme", "light");
    }
  }, [darkMode]);

  if (user) {
    return (
      <Dashboard
        setUser={setUser}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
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
