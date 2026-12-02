import { useState } from 'react'

export function useAuthTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const theme = sessionStorage.getItem('course-theme')
      if (theme) return theme === 'dark'
    } catch { /* Fall back to the system preference. */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  function toggleTheme() {
    try { sessionStorage.setItem('course-theme', dark ? 'light' : 'dark') } catch { /* Storage is optional. */ }
    setDark(!dark)
  }
  return { dark, toggleTheme }
}
