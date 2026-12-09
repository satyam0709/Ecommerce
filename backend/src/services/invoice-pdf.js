import { AppError } from "../lib/AppError.js";
import { logger } from "../lib/logger.js";
import puppeteer from "puppeteer";
import { renderInvoiceHtml } from "./invoice-template.js";

let browserPromise;
let activePdfCount = 0;
const pdfWaiters = [];

async function acquirePdfSlot() {
  if (activePdfCount >= 4) {
    await new Promise((resolve) => pdfWaiters.push(resolve));
  } else {
    activePdfCount += 1;
  }
}

function releasePdfSlot() {
  const next = pdfWaiters.shift();
  if (next) {
    next();
  } else {
    activePdfCount -= 1;
  }
}

async function getBrowser() {
  if (!browserPromise) {
    let launchOptions = { headless: true };
    if (process.platform === "linux") {
      const { default: chromium } = await import("@sparticuz/chromium");
      launchOptions = {
        args: chromium.args,
        executablePath: await chromium.executablePath(),
        headless: true,
      };
    }
    browserPromise = puppeteer.launch(launchOptions);
  }
  try {
    return await browserPromise;
  } catch (error) {
    browserPromise = null;
    throw error;
  }
}

export async function createInvoicePdf(invoice) {
  await acquirePdfSlot();
  try {
    const browser = await getBrowser();
    const page = await browser.newPage();
    try {
      await page.setContent(await renderInvoiceHtml(invoice), {
        waitUntil: "load",
        timeout: 15_000,
      });
      await page.emulateMediaType("print");
      return Buffer.from(
        await page.pdf({
          format: "A4",
          printBackground: true,
          preferCSSPageSize: true,
        }),
      );
    } finally {
      await page.close();
    }
  } catch (error) {
    logger.error({ err: error }, "Invoice PDF rendering failed");
    throw new AppError("Invoice PDF rendering is temporarily unavailable", 503, {
      code: "INVOICE_PDF_UNAVAILABLE",
      cause: error,
    });
  } finally {
    releasePdfSlot();
  }
}

export async function closeInvoiceBrowser() {
  if (!browserPromise) {
    return;
  }
  const browser = await browserPromise;
  browserPromise = null;
  await browser.close();
}
