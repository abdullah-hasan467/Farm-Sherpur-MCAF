// Admin is available ONLY when the site is opened from this computer (localhost) and not in a public-only build.
export const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(
  location.hostname,
);

// Hasan
