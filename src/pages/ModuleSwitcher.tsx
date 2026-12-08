import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { signOut } from '../lib/auth';
import { modules } from '../components/modules';

export default function ModuleSwitcher() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <header className="flex items-center justify-between px-6 md:px-12 py-6 border-b border-[var(--border)]">
        <span className="font-bold text-xl tracking-tight text-[var(--text-h)]">Quicky</span>
        <button onClick={handleLogout} className="btn gap-2">
          <LogOut size={18} />
          <span>Log out</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <h1 className="text-3xl font-extrabold text-[var(--text-h)] tracking-tight mb-8">Choose a module</h1>
        <div className="grid gap-6 w-full max-w-3xl md:grid-cols-2">
          {modules.map(({ name, description, icon: Icon, home }) => (
            <Link
              key={name}
              to={home}
              className="flex flex-col items-start gap-3 text-left p-6 rounded-2xl border border-[var(--border)] bg-[rgba(58,42,29,0.3)] hover:border-[var(--accent)] hover:bg-[var(--accent-bg)] transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-[var(--accent)] flex items-center justify-center">
                <Icon className="text-[var(--bg)]" size={20} />
              </div>
              <span className="text-xl font-bold text-[var(--text-h)]">{name}</span>
              <span className="text-sm text-[var(--text)]/70">{description}</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
