// tiny event helpers shared by several screens (avoids circular imports)
export const openSettings = (tab = "lists") => window.dispatchEvent(new CustomEvent("open-settings", { detail: tab }));
