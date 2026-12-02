import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, "docs", "screenshots");
const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_BIN,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for preview server
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const viteBin = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
  const server = spawn(
    process.execPath,
    [viteBin, "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, stdio: "pipe" },
  );

  let browser;
  try {
    await waitForServer(URL);

    const executablePath = findBrowserExecutable();
    browser = await chromium.launch({
      headless: true,
      executablePath,
    });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 920 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const externalImageRequests = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const reqUrl = req.url();
      if (
        !reqUrl.startsWith(URL) &&
        !reqUrl.startsWith("data:") &&
        !reqUrl.startsWith("blob:") &&
        !reqUrl.startsWith("https://fonts.googleapis.com") &&
        !reqUrl.startsWith("https://fonts.gstatic.com")
      ) {
        externalImageRequests.push(`${req.method()} ${reqUrl}`);
      }
    });

    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.getByText("Live Depth-Aware ASCII Studio").waitFor();

    // 1. Load Prism Sphere sample and wait for intro stagger reveal to settle
    await page.getByRole("button", { name: "Prism Sphere" }).click();
    await page.waitForTimeout(1600);

    const canvasPixels = await page.evaluate(() => {
      const canvas = document.querySelector("canvas#canvas");
      if (!canvas) return 0;
      const ctx = canvas.getContext("2d");
      if (!ctx) return 0;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let nonBg = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i] > 25 || data[i + 1] > 25 || data[i + 2] > 25) nonBg++;
      }
      return nonBg;
    });
    if (canvasPixels === 0) {
      throw new Error("Canvas remained blank after loading Prism Sphere sample.");
    }

    // 2. Click on canvas to trigger expanding circular wave + capture Studio Mint screenshot
    await page.locator("#settingsToggle").click();
    await page.getByRole("button", { name: "Studio Mint" }).click();
    await page.mouse.click(620, 440);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "studio-mint.png") });

    // 3. Switch to Signal Bust sample and capture Kinetic Void screenshot
    await page.getByRole("button", { name: "Kinetic Void" }).click();
    await page.keyboard.press("ArrowRight").catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "noir-halftone.png") });

    // 4. Switch to Amber Matrix preset and capture screenshot
    await page.getByRole("button", { name: "Amber Matrix" }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "amber-matrix.png") });

    // 5. Invalid file upload shows toast and keeps app running
    const invalidPath = path.join(ROOT, "tests", "e2e", "tmp-invalid.png");
    fs.writeFileSync(invalidPath, "not actually a png");
    try {
      await page.locator("#imageInput").setInputFiles(invalidPath);
      await page.locator("#toast.show").waitFor();
    } finally {
      fs.unlinkSync(invalidPath);
    }

    // 6. Export PNG download test
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#panel").getByRole("button", { name: "Export PNG", exact: true }).click(),
    ]);
    const downloadPath = await download.path();
    const stat = downloadPath ? fs.statSync(downloadPath) : null;
    if (!stat || stat.size < 5000) {
      throw new Error(`Exported PNG was missing or too small (${stat?.size ?? 0} bytes).`);
    }

    // 7. Test Hide UI (H) toggle and restore
    await page.keyboard.press("h");
    await page.waitForTimeout(100);
    const cornerHidden = await page.locator("#cornerControls").evaluate((el) => el.classList.contains("hidden"));
    if (!cornerHidden) throw new Error("Pressing H did not hide corner controls.");
    await page.keyboard.press("h");

    // 8. Mobile viewport overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (overflow.scrollWidth > overflow.innerWidth) {
      throw new Error(`Mobile horizontal overflow detected: ${overflow.scrollWidth} > ${overflow.innerWidth}`);
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }
    if (externalImageRequests.length > 0) {
      throw new Error(`Unexpected external requests: ${JSON.stringify(externalImageRequests)}`);
    }

    console.log(
      JSON.stringify(
        {
          status: "PASS",
          exportedPngBytes: stat.size,
          exportedFilename: download.suggestedFilename(),
          mobileViewport: overflow,
          screenshots: ["studio-mint.png", "noir-halftone.png", "amber-matrix.png"],
        },
        null,
        2,
      ),
    );
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
