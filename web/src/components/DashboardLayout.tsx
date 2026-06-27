import {
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Radar,
  Settings,
  UserCircle,
  Globe,
  Menu,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/settings/cv', label: 'CV', icon: FileText },
  { to: '/settings/profile', label: 'Profile', icon: UserCircle },
  { to: '/settings/sources', label: 'Sources', icon: Globe },
  { to: '/settings/credentials', label: 'Credentials', icon: KeyRound },
]

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, signOutUser, user } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="noise-bg min-h-screen flex">
      {/* Mobile overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar border-r border-border/40 transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 px-6 py-6 border-b border-border/30">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15">
            <Radar className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-base font-bold text-foreground tracking-tight">
              Job Radar
            </h1>
            <p className="text-xs text-muted-foreground truncate max-w-[140px]">
              {profile?.email || user?.email}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'bg-primary/10 text-primary shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="px-3 py-4 border-t border-border/30">
          <button
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-destructive/10 hover:text-destructive"
            type="button"
            onClick={signOutUser}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 border-b border-border/30 bg-background/80 backdrop-blur-md lg:hidden">
          <button
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <Radar className="h-4 w-4 text-primary" />
            <span className="font-display text-sm font-semibold">Job Radar</span>
          </div>
        </header>

        <div className="px-6 py-8 lg:px-10 lg:py-10 relative z-10">
          {children}
        </div>
      </main>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string
  description?: string
  eyebrow?: string
  actions?: React.ReactNode
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 animate-fade-in-up">
      <div>
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-wider text-primary mb-2">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl font-bold text-foreground lg:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-sm text-muted-foreground max-w-lg">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
