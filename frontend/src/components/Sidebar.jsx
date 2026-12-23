import React from 'react';

const icons = {
  dashboard: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-12h8V3h-8v6z" />
  ),
  depots: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 21h18M4 21V9l8-5 8 5v12M9 21v-6h6v6" />
  ),
  customers: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m8-4a4 4 0 11-8 0 4 4 0 018 0zm6 3a3 3 0 11-6 0 3 3 0 016 0zM7 13a3 3 0 11-6 0 3 3 0 016 0z" />
  ),
  vehicles: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 7h11v10H3V7zm11 3h4l3 3v4h-7v-7zM7.5 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm10 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
  ),
  optimize: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 10V3L4 14h7v7l9-11h-7z" />
  ),
  analytics: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 20h16M7 16v-5m5 5V7m5 9v-8" />
  ),
  scenarios: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
  ),
  forecast: (
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 17l6-6 4 4 8-8m0 0h-5m5 0v5" />
  ),
};

export function NavIcon({ name, className = 'w-5 h-5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      {icons[name]}
    </svg>
  );
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'depots', label: 'Depots', icon: 'depots' },
  { id: 'customers', label: 'Customers', icon: 'customers' },
  { id: 'vehicles', label: 'Vehicles', icon: 'vehicles' },
  { id: 'optimize', label: 'Route Optimization', icon: 'optimize' },
  { id: 'analytics', label: 'Analytics', icon: 'analytics' },
  { id: 'scenarios', label: 'Scenario Testing', icon: 'scenarios' },
  { id: 'forecast', label: 'Demand Forecast', icon: 'forecast', badge: 'AI' },
];

export default function Sidebar({ activePage, onSelect, mobileOpen, onClose, counts }) {
  const sidebarBody = (
    <div className="flex flex-col h-full atlas-sidebar text-white shadow-xl">
      {/* Brand */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shrink-0"
          style={{
            background: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 60%, #ff6b4a 100%)',
          }}
        >
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.1}
              d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-white leading-none">
            RouteOpt <span className="text-[#5eead4]">AI</span>
          </h1>
          <p className="text-[11px] font-medium text-[#a9cec9] mt-1">MD-CVRP Platform</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activePage === item.id;
          const count = counts?.[item.id];
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelect(item.id);
                onClose?.();
              }}
              className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 overflow-hidden ${
                isActive
                  ? 'text-white shadow-[0_0_22px_rgba(20,184,166,0.22)] border border-[#5eead4]/30'
                  : 'text-[#cde4e0] hover:bg-white/[0.07] hover:text-white border border-transparent'
              }`}
              style={
                isActive
                  ? {
                      background:
                        'linear-gradient(90deg, rgba(20,184,166,0.26) 0%, rgba(15,118,110,0.14) 100%)',
                    }
                  : undefined
              }
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full"
                  style={{ backgroundColor: '#ff6b4a' }}
                />
              )}
              <span className="flex items-center gap-3 pl-0.5">
                <span className={isActive ? 'text-[#5eead4]' : 'text-[#8cb7b1]'}>
                  <NavIcon name={item.icon} />
                </span>
                {item.label}
              </span>
              {item.badge ? (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-[#6d28d9] text-white'
                      : 'bg-[#6d28d9]/35 text-[#e9d5ff] border border-[#c4b5fd]/30'
                  }`}
                >
                  {item.badge}
                </span>
              ) : typeof count === 'number' ? (
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                    isActive
                      ? 'bg-[#ff6b4a] text-white'
                      : 'bg-white/10 text-[#a9cec9]'
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Engine footer */}
      <div className="p-4 border-t border-white/10">
        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-[#5eead4] animate-pulse" />
            Open-Source Stack
          </div>
          <p className="text-[11px] text-[#a9cec9] mt-1.5 leading-relaxed">
            Google OR-Tools · OSRM · Leaflet · FastAPI · SQLite
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{sidebarBody}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0b2a2c]/55 backdrop-blur-sm" onClick={onClose} />
          <div className="relative w-64 max-w-[85vw] h-full shadow-2xl">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
