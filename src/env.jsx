// hostLocal  : the site is opened from this computer (localhost).
// apiOn      : the farm REST API answered at start-up (npm run dev / npm start). Then the admin always works through the API.
// isLocal    : "the admin runs in this browser" = localhost OR the API is on.
export const hostLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
export let isLocal = hostLocal;
export let apiOn = false;
export const enableApi = () => {
  apiOn = true;
  isLocal = true;
};

// Hasan
