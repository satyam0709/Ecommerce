import { readFile } from "node:fs/promises";
import path from "node:path";
import { logger } from "../lib/logger.js";
import { matchesMime, uploadsDirectory } from "../lib/upload.js";

const LOGO_MIME_TYPES = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function currencyFormatter(currency) {
  const formatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: String(currency || "INR"),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (value) => formatter.format(Number(value ?? 0));
}

function invoiceDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function addressLines(address, email = "") {
  return [
    address?.fullName,
    address?.line1,
    address?.line2,
    [address?.city, address?.state, address?.postalCode].filter(Boolean).join(", "),
    address?.country,
    address?.phone ? `Phone: ${address.phone}` : "",
    email ? `Email: ${email}` : "",
  ].filter(Boolean);
}

function renderAddress(address, email) {
  const lines = addressLines(address, email);
  return lines.length
    ? lines.map((line) => `<div>${escapeHtml(line)}</div>`).join("")
    : "<div>—</div>";
}

function renderItem(item, formatMoney) {
  const details = [item.variantSku || item.sku, item.size, item.color]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" · ");
  return `<tr>
    <td class="description">
      <strong>${escapeHtml(item.name)}</strong>
      ${details ? `<span class="item-meta">${details}</span>` : ""}
      ${item.hsnCode ? `<span class="item-meta">HSN ${escapeHtml(item.hsnCode)}</span>` : ""}
    </td>
    <td class="number">${escapeHtml(item.quantity)}</td>
    <td class="money">${escapeHtml(formatMoney(item.price))}</td>
    <td class="money">${escapeHtml(formatMoney(item.discount))}</td>
    <td class="money">${escapeHtml(formatMoney(item.tax))}</td>
    <td class="money total-cell">${escapeHtml(formatMoney(item.total))}</td>
  </tr>`;
}

async function inlineInvoiceLogo(logoPath) {
  const match = /^\/uploads\/([a-z\d][a-z\d._-]{0,255})$/i.exec(String(logoPath ?? ""));
  if (!match) {
    return "";
  }
  const mime = LOGO_MIME_TYPES[path.extname(match[1]).toLowerCase()];
  if (!mime) {
    return "";
  }

  try {
    const image = await readFile(path.join(uploadsDirectory(), match[1]));
    if (image.length > 1024 * 1024 || !matchesMime(image, mime)) {
      logger.warn({ logo: match[1] }, "Invoice logo is invalid; using the brand mark");
      return "";
    }
    return `data:${mime};base64,${image.toString("base64")}`;
  } catch (error) {
    if (error?.code === "ENOENT") {
      logger.warn({ logo: match[1] }, "Invoice logo file is missing; using the brand mark");
      return "";
    }
    throw error;
  }
}

export async function renderInvoiceHtml(invoice) {
  const formatMoney = currencyFormatter(invoice.currency);
  const tax = invoice.taxBreakdown ?? {};
  const seller = invoice.seller ?? {};
  const issuedDate = invoiceDate(invoice.issuedAt);
  const logoDataUrl = await inlineInvoiceLogo(seller.logoPath);
  const brandMark = logoDataUrl
    ? `<img class="mark" src="${escapeHtml(logoDataUrl)}" alt="${escapeHtml(seller.name)} logo">`
    : `<svg class="mark" viewBox="0 0 64 64" role="img" aria-label="Loom &amp; Line">
              <circle cx="32" cy="32" r="30" fill="#30332d"/>
              <text x="32" y="36" fill="#fffefa" font-family="Georgia, serif" font-size="16" text-anchor="middle" letter-spacing="-1">L&amp;L</text>
              <circle cx="32" cy="32" r="26.5" fill="none" stroke="#a9b09e" stroke-width=".7"/>
            </svg>`;
  const itemRows = (invoice.items ?? []).map((item) => renderItem(item, formatMoney)).join("");
  const taxRows = [
    ["CGST", tax.cgst],
    ["SGST", tax.sgst],
    ["IGST", tax.igst],
  ]
    .filter(([, amount]) => Number(amount) !== 0)
    .map(
      ([label, amount]) =>
        `<div class="summary-row"><span>${label}</span><strong>${escapeHtml(formatMoney(amount))}</strong></div>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Invoice ${escapeHtml(invoice.invoiceNumber)} · ${escapeHtml(seller.name)}</title>
    <style>
      :root { color-scheme: light; --ink: #292a26; --muted: #77786f; --line: #dedbd1; --olive: #68745f; --paper: #fffefa; --canvas: #f0ede5; }
      * { box-sizing: border-box; }
      html { background: var(--canvas); }
      body { margin: 0; padding: 28px 16px; color: var(--ink); font: 13px/1.5 "Segoe UI", Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .sheet { width: min(100%, 210mm); min-height: 297mm; margin: 0 auto; padding: 18mm 17mm 15mm; background: var(--paper); box-shadow: 0 16px 55px rgba(48, 47, 40, .12); }
      .top-rule { height: 5px; margin: -18mm -17mm 13mm; background: var(--olive); }
      .masthead { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; padding-bottom: 26px; border-bottom: 1px solid var(--line); }
      .brand { display: flex; align-items: center; gap: 13px; }
      .mark { width: 58px; height: 58px; flex: 0 0 auto; }
      img.mark { border-radius: 50%; object-fit: contain; }
      .brand-name { font: 600 24px/1.1 Georgia, "Times New Roman", serif; letter-spacing: -.5px; }
      .brand-name span { color: var(--olive); }
      .seller-details { margin-top: 8px; color: var(--muted); font-size: 11px; }
      .seller-details div + div { margin-top: 1px; }
      .invoice-heading { min-width: 190px; text-align: right; }
      .eyebrow { color: var(--olive); font-size: 10px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
      h1 { margin: 4px 0 12px; font: 500 34px/1.1 Georgia, "Times New Roman", serif; letter-spacing: -.7px; }
      .invoice-meta { display: grid; grid-template-columns: auto auto; gap: 4px 14px; justify-content: end; font-size: 11px; }
      .invoice-meta span { color: var(--muted); text-align: right; }
      .invoice-meta strong { text-align: left; }
      .addresses { display: grid; grid-template-columns: 1fr 1fr; gap: 34px; padding: 26px 0 25px; }
      .section-label { margin-bottom: 9px; color: var(--olive); font-size: 10px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; }
      .address-card { min-height: 96px; padding: 13px 15px; border: 1px solid var(--line); border-radius: 3px; color: #575850; font-size: 11px; }
      .address-card div:first-child { color: var(--ink); font-weight: 600; }
      .address-card div + div { margin-top: 2px; }
      .table-wrap { width: 100%; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      thead { display: table-header-group; }
      th { padding: 10px 8px; background: #333630; color: white; font-size: 9px; font-weight: 600; letter-spacing: .8px; text-align: left; text-transform: uppercase; }
      th:first-child { border-radius: 3px 0 0 3px; }
      th:last-child { border-radius: 0 3px 3px 0; }
      th:nth-child(1) { width: 37%; }
      th:nth-child(2) { width: 8%; text-align: center; }
      th:nth-child(n+3) { text-align: right; }
      td { padding: 11px 8px; border-bottom: 1px solid var(--line); vertical-align: top; font-size: 10px; }
      tr { break-inside: avoid; page-break-inside: avoid; }
      .description strong { display: block; font-size: 11px; font-weight: 600; }
      .item-meta { display: block; margin-top: 2px; color: var(--muted); font-size: 9px; }
      .number { text-align: center; font-variant-numeric: tabular-nums; }
      .money { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .total-cell { font-weight: 600; }
      .bottom-grid { display: grid; grid-template-columns: 1fr 260px; gap: 32px; align-items: start; padding-top: 24px; }
      .payment-card { padding: 14px 15px; border-left: 3px solid var(--olive); background: #f5f3ed; }
      .payment-card .section-label { margin-bottom: 5px; }
      .payment-line { color: #56574f; font-size: 11px; }
      .payment-line strong { color: var(--ink); font-weight: 600; }
      .summary { break-inside: avoid; page-break-inside: avoid; }
      .summary-row { display: flex; justify-content: space-between; gap: 16px; padding: 5px 0; color: #616259; font-size: 11px; }
      .summary-row strong { color: var(--ink); font-weight: 500; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .summary-row.total { margin-top: 7px; padding: 12px 0 0; border-top: 1px solid var(--ink); color: var(--ink); font-size: 14px; }
      .summary-row.total strong { color: var(--olive); font: 600 18px/1.2 Georgia, "Times New Roman", serif; }
      .coupon { margin-top: 4px; color: var(--olive); font-size: 10px; }
      .footer { margin-top: 42px; padding-top: 13px; border-top: 1px solid var(--line); color: var(--muted); font-size: 9px; text-align: center; }
      .footer strong { color: var(--ink); font-weight: 600; }
      @page { size: A4; margin: 0; }
      @media print {
        html, body { width: 210mm; min-height: 297mm; padding: 0; background: white; }
        .sheet { width: 210mm; min-height: 297mm; margin: 0; box-shadow: none; }
      }
      @media screen and (max-width: 620px) {
        body { padding: 0; }
        .sheet { min-height: 100vh; padding: 24px 18px; }
        .top-rule { margin: -24px -18px 22px; }
        .masthead { gap: 14px; }
        .mark { width: 44px; height: 44px; }
        .brand-name { font-size: 18px; }
        h1 { font-size: 27px; }
        .invoice-heading { min-width: 142px; }
        .addresses { gap: 12px; }
        .address-card { padding: 10px; }
        .bottom-grid { grid-template-columns: 1fr; gap: 18px; }
        .table-wrap { overflow-x: auto; }
        table { min-width: 560px; }
      }
    </style>
  </head>
  <body>
    <main class="sheet">
      <div class="top-rule"></div>
      <header class="masthead">
        <div>
          <div class="brand">
            ${brandMark}
            <div class="brand-name">${escapeHtml(seller.name)}</div>
          </div>
          <div class="seller-details">
            ${seller.address ? `<div>${escapeHtml(seller.address)}</div>` : ""}
            ${seller.phone ? `<div>${escapeHtml(seller.phone)}</div>` : ""}
            ${seller.email ? `<div>${escapeHtml(seller.email)}</div>` : ""}
            ${seller.gstin ? `<div>GSTIN: ${escapeHtml(seller.gstin)}</div>` : ""}
          </div>
        </div>
        <div class="invoice-heading">
          <div class="eyebrow">Loom &amp; Line · Accounts</div>
          <h1>Invoice</h1>
          <div class="invoice-meta">
            <span>Invoice no.</span><strong>${escapeHtml(invoice.invoiceNumber)}</strong>
            <span>Issue date</span><strong>${escapeHtml(issuedDate)}</strong>
            <span>Order no.</span><strong>${escapeHtml(invoice.orderNumber)}</strong>
          </div>
        </div>
      </header>

      <section class="addresses">
        <div>
          <div class="section-label">Bill to</div>
          <div class="address-card">${renderAddress(invoice.billingAddress, invoice.customer?.email)}</div>
        </div>
        <div>
          <div class="section-label">Ship to</div>
          <div class="address-card">${renderAddress(invoice.shippingAddress)}</div>
        </div>
      </section>

      <section class="table-wrap" aria-label="Invoice items">
        <table>
          <thead><tr>
            <th>Description</th><th>Qty</th><th>Unit price</th><th>Discount</th><th>GST</th><th>Total</th>
          </tr></thead>
          <tbody>${itemRows || '<tr><td colspan="6">No items recorded.</td></tr>'}</tbody>
        </table>
      </section>

      <section class="bottom-grid">
        <div class="payment-card">
          <div class="section-label">Payment details</div>
          <div class="payment-line">Method: <strong>${escapeHtml(invoice.paymentMethod || "—")}</strong></div>
          ${invoice.paymentChannel ? `<div class="payment-line">Paid via: <strong>${escapeHtml(invoice.paymentChannel)}</strong></div>` : ""}
          <div class="payment-line">Status: <strong>${escapeHtml(invoice.paymentStatus || "—")}</strong></div>
          ${invoice.paymentReference ? `<div class="payment-line">Reference: <strong>${escapeHtml(invoice.paymentReference)}</strong></div>` : ""}
          ${invoice.couponCode ? `<div class="coupon">Coupon applied: ${escapeHtml(invoice.couponCode)}</div>` : ""}
        </div>
        <div class="summary">
          <div class="summary-row"><span>Subtotal</span><strong>${escapeHtml(formatMoney(invoice.subtotal))}</strong></div>
          <div class="summary-row"><span>Discount${invoice.couponCode ? ` · ${escapeHtml(invoice.couponCode)}` : ""}</span><strong>−${escapeHtml(formatMoney(invoice.discount))}</strong></div>
          <div class="summary-row"><span>Taxable amount</span><strong>${escapeHtml(formatMoney(tax.taxableAmount))}</strong></div>
          ${taxRows}
          <div class="summary-row"><span>Shipping &amp; handling</span><strong>${escapeHtml(formatMoney(invoice.shippingCharges))}</strong></div>
          <div class="summary-row total"><span>Amount due</span><strong>${escapeHtml(formatMoney(invoice.total))}</strong></div>
        </div>
      </section>

      <footer class="footer">
        <strong>Thank you for choosing ${escapeHtml(seller.name)}.</strong>
        <div>Considered clothing for everyday life.</div>
      </footer>
    </main>
  </body>
</html>`;
}
