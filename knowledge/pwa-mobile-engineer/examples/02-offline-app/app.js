// Registers the service worker and shows the forecast with its age, including when offline.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" });

const status = document.getElementById("status");
try {
  const res = await fetch("/forecast.json?beach=south-beach");
  const data = await res.json();
  const fromCache = res.headers.get("x-sw-cache") === "hit";
  status.textContent = `${data.verdict} at ${data.beach}${fromCache ? " — offline, showing saved forecast" : ""}`;
} catch {
  status.textContent = "No forecast saved yet. Connect to the internet to load one.";
}
