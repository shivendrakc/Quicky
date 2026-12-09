import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Home, LogOut, LayoutGrid } from 'lucide-react';
import { signOut } from '../lib/auth';
import type { AppModule } from './modules';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all ${isActive ? 'bg-[var(--accent-bg)] text-[var(--accent)]' : 'text-[var(--text)]/80 hover:bg-[var(--code-bg)] hover:text-[var(--text-h)]'}`;

export default function DashboardLayout({ module }: { module: AppModule }) {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  const pageTitle =
    module.items.find((item) => currentPath.startsWith(item.to))?.title ?? module.name;

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="flex h-screen bg-[var(--bg)] text-[var(--text)] overflow-hidden w-full font-sans">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 border-r border-[var(--border)] bg-[rgba(58,42,29,0.3)] backdrop-blur-md">
        <div className="p-6 border-b border-[var(--border)]">
          <NavLink to={module.home} className="flex items-center gap-3 no-underline group">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center shadow-lg shadow-[var(--accent)]/20 group-hover:scale-105 transition-transform">
              <Home className="text-[var(--bg)]" size={18} />
            </div>
            <span className="font-bold text-xl tracking-tight text-[var(--text-h)]">Quicky</span>
          </NavLink>
        </div>

        <nav className="flex-1 overflow-y-auto py-6 px-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-[var(--text)]/50 uppercase tracking-wider mb-3 px-3">{module.name}</div>
            <div className="space-y-1">
              {module.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={navLinkClass}>
                  <Icon size={18} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>

          <div className="mb-4 space-y-3">
            <NavLink to="/modules" className={navLinkClass}>
              <LayoutGrid size={18} />
              <span>Switch module</span>
            </NavLink>
            <button onClick={handleLogout} className="btn w-full gap-3">
              <LogOut size={18} />
              <span>Log out</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--bg)] selection:bg-[var(--accent)]/30">
        {/* Top Header Mobile */}
        <header className="md:hidden flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-md z-10">
           <NavLink to={module.home} className="font-bold text-lg tracking-tight text-[var(--text-h)] flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[var(--accent)] flex items-center justify-center">
              <Home className="text-[var(--bg)]" size={12} />
            </div>
            Quicky
          </NavLink>
          <div className="flex items-center gap-4">
            <NavLink to="/modules" className="text-[var(--text-h)]" aria-label="Switch module">
              <LayoutGrid size={20} />
            </NavLink>
            <button onClick={handleLogout} className="btn" aria-label="Log out">
              <LogOut size={20} />
            </button>
          </div>
        </header>

        {/* Top Header Desktop (Subtle) */}
        <header className="hidden md:flex h-16 items-center px-8 border-b border-[var(--border)]/50 shrink-0">
          <h2 className="text-lg font-bold text-[var(--text-h)]">{pageTitle}</h2>
        </header>
        
        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-auto p-4 md:p-8 w-full z-0 relative">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
