import { useEffect, useState } from 'react'

const themeKey = 'course-theme'
type Theme = 'light' | 'dark' | 'system'

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(themeKey)
    return stored === 'dark' || stored === 'system' ? stored : 'light'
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
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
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

  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const dark = theme === 'dark' || (theme === 'system' && systemDark)
  function selectTheme(next: Theme) {
    setTheme(next)
    try { localStorage.setItem(themeKey, next) } catch { /* Use the in-memory selection. */ }
  }

  return { theme, dark, selectTheme, toggleTheme: () => selectTheme(dark ? 'light' : 'dark') }
}
