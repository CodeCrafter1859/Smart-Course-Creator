import { useAuthTheme } from '../auth/useAuthTheme'

export function DashboardPage() {
  const { dark } = useAuthTheme()

  return (
    <div className={dark ? 'dark' : ''}>
      <div className="flex h-dvh">
        <aside aria-label="Sidebar" className="w-14 shrink-0 border-r border-[#e2dfe8] bg-[#f6f2fa] sm:w-24 md:w-48 lg:w-64 dark:border-[#3c3848] dark:bg-[#24212e]" />
        <main aria-label="Dashboard" className="min-w-0 flex-1 bg-white dark:bg-[#181720]" />
      </div>
    </div>
  )
}
