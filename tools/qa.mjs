// Browser QA for the static site: desktop and mobile, console errors, data rendered, demo controls work.
// node tools/qa.mjs <site-root> [screenshot-dir]
import { chromium } from "playwright-core";
import { readdirSync, mkdirSync } from "node:fs";
import { serve } from "./serve.mjs";

const root = process.argv[2] || ".";
const shots = process.argv[3] || "/tmp/site-qa";
mkdirSync(shots, { recursive: true });
const srv = serve(root, 4187);
const ver = readdirSync("/opt/pw-browsers").find((d) => d.startsWith("chromium-"));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${ver}/chrome-linux64/chrome`, args: ["--no-sandbox"] });
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { ok ? pass++ : fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${extra}`); };

for (const [tag, vp] of [["desktop", { width: 1360, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:4187/index.html");
  await page.waitForSelector("#t-self tbody", { timeout: 20000, state: "attached" });
  await page.waitForTimeout(400);
  if (tag === "desktop") {
    check("facts filled", await page.$$eval(".fact b", (b) => b.every((x) => x.textContent.trim().length > 3)));
    check("draw chart has 16 rows", (await page.$$("#chart-draw circle")).length === 32);
    check("physics chart has 4 bars", (await page.$$("#chart-phys path")).length === 4);
    check("seam table rows", (await page.$$("#t-seams tbody tr")).length === 4);
    check("nav table rows", (await page.$$("#t-nav tbody tr")).length === 3);
    check("map seams drawn", (await page.$$("#map line")).length === 4);
    check("measured list", (await page.$$("#measured li")).length >= 5);
    check("no NaN or undefined", !(await page.content()).match(/NaN|undefined/));
    await page.screenshot({ path: `${shots}/desktop-top.png` });
    await page.click('[data-view="raw"]');
    check("raw tab swaps image", (await page.getAttribute("#shot", "src")).includes("meadow-raw"));
    await page.click('[data-view="collision"]');
    check("collision tab swaps image", (await page.getAttribute("#shot", "src")).includes("collision-fixed"));
    await page.hover("#chart-phys rect.hit");
    check("tooltip on hover", await page.isVisible("#tip"));
    await page.screenshot({ path: `${shots}/desktop-full.png`, fullPage: true });
    await page.click("#play");
    check("play inserts the game iframe", (await page.getAttribute("#game", "src")) === "game/index.html");
  } else {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check("mobile: no horizontal overflow", overflow <= 0, `${overflow}px`);
    await page.screenshot({ path: `${shots}/mobile-full.png`, fullPage: true });
  }
  check(`${tag}: no console errors`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.close();
}
await browser.close();
srv.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
