import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard, ClipboardList, Users, BarChart3,
  FileText, Sparkles, Settings, ChevronRight
} from 'lucide-react'

const nav = [
  { to: '/',             label: 'Dashboard',      icon: LayoutDashboard },
  { to: '/actividades',  label: 'Actividades',    icon: ClipboardList },
  { to: '/cobertura',    label: 'Cobertura',       icon: Users },
  { to: '/indicadores',  label: 'Indicadores',    icon: BarChart3 },
  { to: '/informes',     label: 'Informes',       icon: FileText },
  { to: '/intelligence', label: 'SABI Intelligence', icon: Sparkles },
  { to: '/admin',        label: 'Administración', icon: Settings },
]

export default function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-navy-700 border-r border-teal/20 flex flex-col">
        {/* Logo */}
        <div className="p-4 border-b border-teal/20">
          <div className="flex items-center gap-3">
            <img src="/logo.jpg" alt="SABI" className="h-10 w-10 rounded-lg object-cover" />
            <div>
              <p className="font-bold text-white text-sm leading-tight">SABI</p>
              <p className="text-teal text-xs leading-tight">Bienestar e Informes</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-2 space-y-0.5 overflow-y-auto">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
                 ${isActive
                   ? 'bg-teal/20 text-teal border border-teal/30'
                   : 'text-gray-400 hover:text-white hover:bg-surface'
                 }`
              }
            >
              <Icon size={17} />
              <span className="flex-1">{label}</span>
              {to === '/intelligence' && (
                <span className="badge bg-teal/20 text-teal border border-teal/30">IA</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer sidebar */}
        <div className="p-4 border-t border-teal/20">
          <p className="text-xs text-gray-500 text-center">
            SENA — Bienestar al Aprendiz
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto bg-navy">
        <Outlet />
      </main>
    </div>
  )
}
