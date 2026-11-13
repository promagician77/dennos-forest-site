// Loads the Godot web build in headless Chromium (software WebGL2), waits for the game to render,
// takes screenshots in fixed and raw mode, collects console output.
import { chromium } from "playwright-core";
import { readdirSync } from "node:fs";
import { serve } from "./serve.mjs";
const dir = process.argv[2]; const out = process.argv[3] || "/tmp";
const srv = serve(dir, 4183);
const ver = readdirSync("/opt/pw-browsers").find(d => d.startsWith("chromium-"));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${ver}/chrome-linux64/chrome`, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const logs = [];
page.on("console", m => logs.push(m.type() + ": " + m.text()));
page.on("pageerror", e => logs.push("pageerror: " + e.message));
const t0 = Date.now();
await page.goto("http://localhost:4183/index.html");
await page.waitForFunction(() => document.querySelector("#status") && getComputedStyle(document.querySelector("#status")).display === "none" || document.querySelector("#status")?.style.visibility === "hidden", null, { timeout: 180000 }).catch(() => {});
console.log("status hidden after", (Date.now() - t0) / 1000, "s");
await page.waitForTimeout(20000);
console.log(logs.slice(0, 12).join("\n"));
await page.screenshot({ path: `${out}/web_fixed.png`, timeout: 240000 });
console.log("first screenshot at", (Date.now() - t0) / 1000, "s");
console.log(logs.filter(l => /error|Error/.test(l)).slice(0, 20).join("\n"));
await browser.close(); srv.close();
