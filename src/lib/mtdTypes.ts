export type MTDLocation = {
  lat: number;
  lon: number;
};

export type MTDTrip = {
  trip_id: string;
  trip_headsign: string;
  route_id: string;
  block_id: string;
  direction: string;
  service_id: string;
  shape_id: string;
};

export type MTDVehicle = {
  vehicle_id: string;
  trip: MTDTrip;
  location: MTDLocation;
  previous_stop_id: string | null;
  next_stop_id: string | null;
  origin_stop_id: string;
  destination_stop_id: string;
  last_updated: string; // ISO 8601, e.g. "2013-03-04T15:19:33-06:00"
};

export type MTDShapePoint = {
  shape_dist_traveled: number; // cumulative meters along route
  shape_pt_lat: number;
  shape_pt_lon: number;
  shape_pt_sequence: number;
  stop_id?: string; // present only when shape point coincides with a stop
};

export type MTDStopPoint = {
  code: string;
  stop_id: string;
  stop_lat: number;
  stop_lon: number;
  stop_name: string;
};

export type MTDStop = {
  stop_id: string;
  stop_name: string;
  code: string;
  distance?: number;
  stop_points: MTDStopPoint[];
};

export type MTDRoute = {
  route_id: string;
  route_short_name: string;
  route_long_name: string;
  route_color: string;      // hex without #, e.g. "00a638"
  route_text_color: string; // hex without #, e.g. "000000"
};

// API response wrappers
export type VehiclesResponse  = { vehicles: MTDVehicle[]; time: string };
export type ShapesResponse    = { shapes: MTDShapePoint[] };
export type StopsResponse     = { stops: MTDStop[] };
export type RoutesResponse    = { routes: MTDRoute[] };
