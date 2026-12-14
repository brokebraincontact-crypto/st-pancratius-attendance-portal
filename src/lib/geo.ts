export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number;
}

export function getCurrentPosition(options?: PositionOptions): Promise<GeoPosition> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Location is not supported on this device/browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(new Error('Location permission was denied. Please turn on location access for this site and try again.'));
            break;
          case err.POSITION_UNAVAILABLE:
            reject(new Error('Your location could not be determined. Please make sure location/GPS is turned on.'));
            break;
          case err.TIMEOUT:
            reject(new Error('Getting your location took too long. Please try again.'));
            break;
          default:
            reject(new Error('Unable to get your location. Please turn on location and try again.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
        ...options,
      }
    );
  });
}
