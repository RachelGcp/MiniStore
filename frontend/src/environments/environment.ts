// Default configuration, used by `ng serve` and `ng build`.
// The API is on the same origin as the website (Docker / IIS) or reached
// through the dev proxy (proxy.conf.json) while running `ng serve`.
// To call an API on another host, put its full URL here, e.g. 'https://api.example.com/api'
// (the backend would then also need CORS enabled).
export const environment = {
  apiUrl: '/api',
  // false = always talk to the real API. If it fails, the UI shows an error.
  demoMode: false,
};
