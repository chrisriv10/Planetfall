const desktop = window.planetfallDesktop;
const query = new URLSearchParams(window.location.search);
const opensGame = ["family", "room", "account", "brView"].some((key) =>
  query.has(key),
);

// Published Windows apps open the original root URL with their guest preload.
// Keep historical room links and first-party account returns on this origin.
function openGame() {
  window.location.replace(
    "/play/" + window.location.search + window.location.hash,
  );
}

if (desktop?.platform === "win32" && desktop.guestOnly === true) {
  // Electron awaits loadURL("/") before showing the game window. Starting
  // another navigation during that load rejects the launch with ERR_ABORTED.
  const afterLoad = () => window.setTimeout(openGame, 0);
  if (document.readyState === "complete") afterLoad();
  else window.addEventListener("load", afterLoad, { once: true });
} else if (opensGame) {
  openGame();
}
