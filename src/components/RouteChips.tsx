import type { MTDRoute } from '../lib/mtdTypes';

type Props = {
  routes: MTDRoute[];
  activeRouteIds: Set<string>;
  onToggle: (routeId: string) => void;
  onOpenDrawer: () => void;
};

const MAX_CHIPS = 4;

export function RouteChips({ routes, activeRouteIds, onToggle, onOpenDrawer }: Props) {
  const activeRoutes = routes.filter((r) => activeRouteIds.has(r.route_id));
  const inactiveCount = routes.length - activeRoutes.length;
  const visibleChips = activeRoutes.slice(0, MAX_CHIPS);
  const hiddenActive = activeRoutes.length - visibleChips.length;

  return (
    <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5 max-w-[calc(100vw-5rem)]">
      {visibleChips.map((route) => (
        <button
          key={route.route_id}
          onClick={() => onToggle(route.route_id)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shadow-md transition-opacity"
          style={{
            backgroundColor: `#${route.route_color}`,
            color: `#${route.route_text_color}`,
          }}
          title={`Hide ${route.route_long_name}`}
        >
          {route.route_short_name || route.route_id}
          <span className="opacity-70">×</span>
        </button>
      ))}
      {(hiddenActive > 0 || inactiveCount > 0) && (
        <button
          onClick={onOpenDrawer}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-700 text-slate-200 shadow-md"
        >
          {hiddenActive > 0 && `+${hiddenActive} `}
          {inactiveCount > 0 ? `${inactiveCount} hidden` : 'routes'}
        </button>
      )}
    </div>
  );
}
