import { chromium } from "playwright";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
});
await page.goto(pathToFileURL("/workspace/.grok/og-card.html").href, {
  waitUntil: "load",
});
await page.evaluate(() => document.fonts.ready);
const box = await page.evaluate(() => {
  const h = document.querySelector("h1").getBoundingClientRect();
  const k = document.querySelector(".kicker").getBoundingClientRect();
  return {
    title: { x: h.x, y: h.y, w: h.width, h: h.height, text: document.querySelector("h1").innerText },
    kicker: { x: k.x, y: k.y, w: k.width, text: document.querySelector(".kicker").innerText },
    font: getComputedStyle(document.querySelector("h1")).fontFamily,
  };
});
console.log(JSON.stringify(box));
await page.screenshot({
  path: "/workspace/.grok/og-raw.png",
  type: "png",
  clip: { x: 0, y: 0, width: 1200, height: 630 },
});
await browser.close();
