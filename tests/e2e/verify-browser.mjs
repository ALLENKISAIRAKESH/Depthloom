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
      // Wait for server startup
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const viteBin = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
  const server = spawn(process.execPath, [viteBin, "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
    cwd: ROOT,
    stdio: "pipe",
  });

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
    await page.getByText("Drop an image to begin.").waitFor();

    // 1. Load built-in sample "Prism Sphere"
    await page.getByRole("button", { name: "Prism Sphere" }).click();
    await page.getByText(/sample-prism-sphere\.png/).waitFor();

    // Verify canvas is populated with non-empty pixels across the center artwork area
    await page.waitForTimeout(150);
    const canvasPixels = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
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

    // 2. Capture Studio Mint preset screenshot
    await page.getByRole("button", { name: "Studio Mint" }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "studio-mint.png") });

    // 3. Pointer interaction test over canvas
    const canvasBox = await page.locator("canvas").boundingBox();
    if (!canvasBox) throw new Error("Canvas bounding box missing.");
    await page.mouse.move(canvasBox.x + canvasBox.width * 0.45, canvasBox.y + canvasBox.height * 0.45);
    await page.mouse.move(canvasBox.x + canvasBox.width * 0.58, canvasBox.y + canvasBox.height * 0.52, { steps: 5 });
    await page.waitForTimeout(120);

    // 4. Switch to Noir Halftone and capture screenshot
    await page.getByRole("button", { name: "Signal Bust" }).waitFor({ state: "hidden" }).catch(() => {});
    await page.getByRole("button", { name: "Noir Halftone" }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "noir-halftone.png") });

    // 5. Switch to Amber Matrix and toggle depth band preview
    await page.getByRole("button", { name: "Amber Matrix" }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "amber-matrix.png") });

    await page.getByLabel("Preview bands").check();
    await page.waitForTimeout(80);
    await page.getByLabel("Preview bands").uncheck();

    // 6. Invalid file test (text disguised as .png) preserves current artwork and shows alert
    const invalidPath = path.join(ROOT, "tests", "e2e", "tmp-invalid.png");
    fs.writeFileSync(invalidPath, "not actually a png");
    try {
      await page.locator('input[aria-label="Upload source image"]').setInputFiles(invalidPath);
      await page.getByRole("alert").waitFor();
    } finally {
      fs.unlinkSync(invalidPath);
    }

    // 7. Export PNG download test
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export PNG/i }).click(),
    ]);
    const downloadPath = await download.path();
    const stat = downloadPath ? fs.statSync(downloadPath) : null;
    if (!stat || stat.size < 5000) {
      throw new Error(`Exported PNG was missing or unexpectedly small (${stat?.size ?? 0} bytes).`);
    }

    // 8. Reset and Clear flows
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await page.getByRole("button", { name: "Clear" }).click();
    await page.getByText("Drop an image to begin.").waitFor();

    // 9. Mobile viewport overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Horizon Ridges" }).click();
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (overflow.scrollWidth > overflow.innerWidth) {
      throw new Error(`Mobile horizontal overflow detected: ${overflow.scrollWidth} > ${overflow.innerWidth}`);
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors detected: console=${JSON.stringify(consoleErrors)} page=${JSON.stringify(pageErrors)}`);
    }
    if (externalImageRequests.length > 0) {
      throw new Error(`Unexpected external network requests: ${JSON.stringify(externalImageRequests)}`);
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
