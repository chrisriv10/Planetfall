const desktop = window.planetfallDesktop;
const query = new URLSearchParams(window.location.search);
const opensGame = ["family", "room", "account", "brView"].some((key) =>
  query.has(key),
);

// Published Windows apps open the original root URL with their guest preload.
// Keep historical room links and first-party account returns on this origin.
if (
  (desktop?.platform === "win32" && desktop.guestOnly === true) ||
  opensGame
) {
  window.location.replace(
    "/play/" + window.location.search + window.location.hash,
  );
}
