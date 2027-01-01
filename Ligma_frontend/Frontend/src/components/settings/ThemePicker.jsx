import { useTheme } from "next-themes";

const THEMES = [
  { value: "light", label: "Light", mats: ["is-light"] },
  { value: "dark", label: "Dark", mats: ["is-dark"] },
  { value: "system", label: "System", mats: ["is-light", "is-dark"] },
];

export function ThemePicker() {
  const { theme, setTheme } = useTheme();

  return (
    <fieldset className="mt-5 grid grid-cols-3 gap-4">
      <legend className="sr-only">Theme</legend>
      {THEMES.map(({ value, label, mats }) => (
        <label key={value} className="theme-choice">
          <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
          <span aria-hidden="true" className="theme-mat">
            {mats.map((mat) => <span key={mat} className={mat} />)}
          </span>
          <span className="theme-name">{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
