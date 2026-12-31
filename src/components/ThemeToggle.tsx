import { useState } from 'react'

/** Dark is the default. index.html restores a saved light theme before the page is drawn. */
export function ThemeToggle() {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light')

  function toggle() {
    const theme = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    setLight(!light)
    try {
      localStorage.theme = theme
    } catch {
      // Storage can be blocked; the choice then lasts until the page is reloaded.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? 'Zum dunklen Design wechseln' : 'Zum hellen Design wechseln'}
      className="grid size-11 place-items-center rounded-md"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {light ? (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  )
}
