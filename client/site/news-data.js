import novaArt from "./media/nova-clock-exchange.jpg?url";
import offlineArt from "./media/offline-concourse.png?url";
import releaseArt from "./media/hero.webp?url";

// Add entries after their release is live.
export const news = Object.freeze([
  {
    id: "nova-block",
    title: "A new route through Nova Block",
    date: "2026-12-28",
    displayDate: "December 28, 2026",
    version: "v0.4.0",
    image: novaArt,
    width: 1280,
    height: 720,
    alt: "The elevated Clock Exchange crossing in Nova Block, with illuminated routes and a planet beyond the station",
    summary:
      "Fight around the Clock Exchange, cross elevated routes and take cover in connected station buildings. v0.4.0 also brings movement fixes and updated Windows offline play.",
    url: "https://github.com/chrisriv10/Planetfall/releases/tag/v0.4.0",
  },
  {
    id: "offline-play",
    title: "Offline play comes to Windows",
    date: "2026-12-22",
    displayDate: "December 22, 2026",
    version: "v0.3.0",
    image: offlineArt,
    width: 1440,
    height: 900,
    alt: "Seating, storefronts and a stairway inside Orbital Isle’s redesigned Void Mall",
    summary:
      "Take on bots in all four game families without a connection. Explore redesigned rooms on Orbital Isle and battle through the new Nova Block interiors.",
    url: "https://github.com/chrisriv10/Planetfall/releases/tag/v0.3.0",
  },
  {
    id: "beyond-the-launch",
    title: "Beyond the Launch + Windows",
    date: "2026-11-22",
    displayDate: "November 22, 2026",
    version: "v0.2.0",
    image: releaseArt,
    width: 1600,
    height: 900,
    alt: "Planetfall astronauts floating among tiny planets",
    summary:
      "Find a public Classic match, track achievements in Career, or play in the Windows desktop app.",
    url: "https://github.com/chrisriv10/Planetfall/releases/tag/v0.2.0",
  },
]);

for (const list of document.querySelectorAll("[data-news-list]")) {
  list.replaceChildren();
  for (const item of news) {
    const article = document.createElement("article");
    article.className = "news-card release-article";
    article.id = item.id;
    const image = document.createElement("img");
    image.src = item.image;
    image.alt = item.alt;
    image.width = item.width;
    image.height = item.height;
    image.loading = "lazy";
    const copy = document.createElement("div");
    copy.className = "news-copy";
    const date = document.createElement("time");
    date.dateTime = item.date;
    date.textContent = `${item.displayDate} · ${item.version}`;
    const title = document.createElement(
      list.dataset.newsList === "page" ? "h2" : "h3",
    );
    title.textContent = item.title;
    const description = document.createElement("p");
    description.textContent = item.summary;
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = item.url;
    link.textContent = "Read release notes";
    copy.append(date, title, description, link);
    article.append(image, copy);
    list.append(article);
  }
}
