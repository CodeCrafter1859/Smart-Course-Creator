import { useEffect, useState } from 'react'

const themeKey = 'course-theme'
type Theme = 'light' | 'dark'

function readTheme(): Theme {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function useAuthTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  useEffect(() => {
    function syncTheme() {
      try {
        const saved = localStorage.getItem(themeKey)
        if (saved === 'light' || saved === 'dark') {
          setTheme(saved)
        } else {
          localStorage.setItem(themeKey, 'light')
          setTheme('light')
        }
      } catch { /* The toggle still works when browser storage is unavailable. */ }
    }

    function onStorage(event: StorageEvent) {
      if (event.storageArea === localStorage && (event.key === themeKey || event.key === null)) syncTheme()
    }

    window.addEventListener('storage', onStorage)
    syncTheme()
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    try { localStorage.setItem(themeKey, next) } catch { /* Use the in-memory selection. */ }
  }

  return { dark: theme === 'dark', toggleTheme }
}
