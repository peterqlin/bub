import { useState, useCallback } from 'react';

export type UserLocation = { lat: number; lon: number };
export type LocationState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'granted'; location: UserLocation }
  | { status: 'denied' }
  | { status: 'error'; message: string };

export function useUserLocation() {
  const [state, setState] = useState<LocationState>({ status: 'idle' });

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ status: 'error', message: 'Geolocation not supported' });
      return;
    }
    setState({ status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          status: 'granted',
          location: {
            lat: position.coords.latitude,
            lon: position.coords.longitude,
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setState({ status: 'denied' });
        } else {
          setState({ status: 'error', message: error.message });
        }
      },
    );
  }, []);

  return { state, requestLocation };
}
