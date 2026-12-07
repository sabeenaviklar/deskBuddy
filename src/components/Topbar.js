
function Topbar({ user, theme, setTheme }) {
  return (
    <div className="topbar">
      <input
        type="search"
        placeholder="Search..."
        aria-label="Search"
      />

      <div className="theme-controls">
        <select
          className="theme-select"
          value={theme}
          onChange={(event) => setTheme(event.target.value)}
          aria-label="Choose application theme"
        >
          <option value="beige">🤎 Beige</option>
          <option value="lavender">💜 Lavender</option>
          <option value="pink">🌸 Rose Pink</option>
          <option value="dark">🌙 Dark Mode</option>
        </select>
      </div>
    </div>
  );
}

export default Topbar;
