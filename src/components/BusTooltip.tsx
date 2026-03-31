import type { MTDVehicle, MTDRoute } from '../lib/mtdTypes';

type Props = {
  vehicle: MTDVehicle;
  routes: MTDRoute[];
  onClose: () => void;
};

function timeSince(isoString: string): string {
  const seconds = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
}

export function BusTooltip({ vehicle, routes, onClose }: Props) {
  const route = routes.find((r) => r.route_id === vehicle.trip.route_id);
  const color = route ? `#${route.route_color}` : '#6b7280';

  return (
    <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 w-72 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
      {/* Color bar */}
      <div className="h-1.5 w-full" style={{ backgroundColor: color }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide font-medium">
              {vehicle.trip.route_id}
            </p>
            <p className="text-sm font-semibold text-slate-100 mt-0.5">
              {vehicle.trip.trip_headsign}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 p-1 -mt-1 -mr-1"
          >
            ×
          </button>
        </div>
        <div className="mt-3 space-y-1.5 text-xs text-slate-400">
          {vehicle.next_stop_id && (
            <div className="flex justify-between">
              <span>Next stop</span>
              <span className="text-slate-200 font-mono">{vehicle.next_stop_id}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Last GPS ping</span>
            <span className="text-slate-200">{timeSince(vehicle.last_updated)}</span>
          </div>
          <div className="flex justify-between">
            <span>Vehicle ID</span>
            <span className="text-slate-200 font-mono">{vehicle.vehicle_id}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
