import releaseArt from "./media/hero.webp?url";

// Add entries after their release is live.
export const news = Object.freeze([
  {
    id: "beyond-the-launch",
    title: "Beyond the Launch + Windows",
    date: "2026-11-22",
    displayDate: "November 22, 2026",
    version: "v0.2.0",
    image: releaseArt,
    alt: "Planetfall astronauts and tiny planets, rendered from game models",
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
    image.width = 1280;
    image.height = 720;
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
