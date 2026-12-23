// Used only by `ng build --configuration demo` (the GitHub Pages build).
// GitHub Pages cannot run the .NET backend, so the app is EXPLICITLY switched to
// demo mode: sample products, simulated orders and a visible "DEMO MODE" banner.
export const environment = {
  apiUrl: '/api', // not used in demo mode
  demoMode: true,
};
