import type { MTDRoute } from '../lib/mtdTypes';

type Props = {
  routes: MTDRoute[];
  activeRouteIds: Set<string>;
  onToggle: (routeId: string) => void;
  onClose: () => void;
  isOpen: boolean;
};

export function RouteDrawer({ routes, activeRouteIds, onToggle, onClose, isOpen }: Props) {
  if (!isOpen) return null;

  const allActive = routes.every((r) => activeRouteIds.has(r.route_id));
  const noneActive = routes.every((r) => !activeRouteIds.has(r.route_id));

  function handleSelectAll() {
    routes.forEach((r) => {
      if (!activeRouteIds.has(r.route_id)) onToggle(r.route_id);
    });
  }

  function handleSelectNone() {
    routes.forEach((r) => {
      if (activeRouteIds.has(r.route_id)) onToggle(r.route_id);
    });
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="absolute inset-0 z-20 bg-black/40"
        onClick={onClose}
      />
      {/* Drawer */}
      <div className="absolute bottom-0 left-0 right-0 z-30 bg-slate-800 rounded-t-2xl shadow-xl max-h-[60vh] flex flex-col">
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-700">
          <span className="text-sm font-semibold text-slate-100">All Routes</span>
          <div className="flex gap-2">
            <button
              onClick={handleSelectAll}
              disabled={allActive}
              className="text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40"
            >
              Select all
            </button>
            <span className="text-slate-600">·</span>
            <button
              onClick={handleSelectNone}
              disabled={noneActive}
              className="text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40"
            >
              None
            </button>
          </div>
        </div>
        {/* Route list */}
        <div className="overflow-y-auto flex-1 py-1">
          {routes.map((route) => {
            const active = activeRouteIds.has(route.route_id);
            return (
              <button
                key={route.route_id}
                onClick={() => onToggle(route.route_id)}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-700/50 transition-colors"
              >
                {/* Color swatch */}
                <div
                  className="w-4 h-4 rounded-full flex-shrink-0"
                  style={{ backgroundColor: `#${route.route_color}`, opacity: active ? 1 : 0.3 }}
                />
                <span className={`text-sm flex-1 text-left ${active ? 'text-slate-100' : 'text-slate-500'}`}>
                  {route.route_long_name || route.route_id}
                </span>
                {/* Toggle */}
                <div
                  className={`w-8 h-5 rounded-full transition-colors flex-shrink-0 ${active ? 'bg-green-500' : 'bg-slate-600'}`}
                >
                  <div
                    className={`w-3.5 h-3.5 bg-white rounded-full m-0.5 shadow transition-transform ${active ? 'translate-x-3' : 'translate-x-0'}`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
