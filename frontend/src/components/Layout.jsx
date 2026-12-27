import React from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  FlaskConical,
  History,
  LogOut,
  User,
  Droplet,
  MapPin
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { to: '/', label: 'Overview & Analytics', icon: LayoutDashboard, end: true },
    { to: '/stations', label: 'Stations', icon: MapPin },
    { to: '/analyze', label: 'Lab & What-If Simulator', icon: FlaskConical },
    { to: '/history', label: 'Audit Logs & Reports', icon: History }
  ];

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Deep Navy/Slate Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-900 border-r border-slate-800 flex lg:flex-col items-center lg:items-stretch justify-between shrink-0 no-print">
        <div className="flex lg:block items-center min-w-0">
          {/* Logo & Header */}
          <div className="hidden lg:flex px-6 py-5 border-b border-slate-800 items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center">
              <Droplet className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-white font-bold tracking-tight text-lg">AquaSense</span>
                <span className="text-sky-400 font-extrabold text-xs px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-800">AI</span>
              </div>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold mt-0.5">Water Intelligence</p>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="flex lg:block p-2 lg:p-4 gap-1 lg:space-y-1.5">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-sky-600/15 text-sky-400 border border-sky-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden lg:inline">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-2 lg:p-4 lg:border-t border-slate-800 lg:bg-slate-950/40">
          <div className="hidden lg:flex items-center space-x-3 mb-3 px-2">
            <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300">
              <User className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">{user?.name || 'Lab Analyst'}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center space-x-2 py-2 px-3 text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg border border-transparent hover:border-rose-900/40 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      {/* relative keeps hidden screen-reader text inside this area, so the window itself never scrolls */}
      <main className="relative flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Dynamic Outlet */}
        <div className="p-4 lg:p-8 flex-1">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
