import { roundMoney } from "../lib/utils.js";
import { Setting, TaxRate } from "../models/system.js";
export async function calculateTax(items, shippingState, session) {
  const ratesQuery = TaxRate.find({ isActive: true });
  const siteQuery = Setting.findOne({ key: "tax" });
  if (session) {
    ratesQuery.session(session);
    siteQuery.session(session);
  }
  const [rates, site] = await Promise.all([ratesQuery.lean(), siteQuery.lean()]);
  const taxConfig = site?.value ?? {};
  const businessState = String(taxConfig.state ?? "Delhi");
  const interState =
    shippingState.trim().toLowerCase() !== businessState.trim().toLowerCase() &&
    shippingState.trim() !== "";
  let taxableAmount = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  const breakdown = [];
  const lineTaxes = [];
  for (const item of items) {
    let lineTaxableAmount = item.amount;
    let lineCgst = 0;
    let lineSgst = 0;
    let lineIgst = 0;
    const rate =
      rates.find((entry) => {
        if (entry.productIds.some((id) => String(id) === item.productId)) {
          return true;
        }
        if (entry.categoryIds.some((id) => String(id) === item.categoryId)) {
          return true;
        }
        return item.hsnCode ? entry.hsnCodes.includes(item.hsnCode) : false;
      }) ??
      rates.find(
        (entry) =>
          entry.categoryIds.length === 0 &&
          entry.productIds.length === 0 &&
          entry.hsnCodes.length === 0,
      );
    if (!rate || rate.rate <= 0 || rate.gstType === "NONE") {
      taxableAmount += lineTaxableAmount;
      lineTaxes.push({
        taxableAmount: roundMoney(lineTaxableAmount),
        cgst: 0,
        sgst: 0,
        igst: 0,
        total: 0,
      });
      continue;
    }
    if (rate.inclusive) {
      const base = item.amount / (1 + rate.rate / 100);
      const taxAmount = item.amount - base;
      lineTaxableAmount = base;
      if (interState || rate.gstType === "IGST") {
        igst += taxAmount;
        lineIgst = taxAmount;
      } else {
        cgst += taxAmount / 2;
        sgst += taxAmount / 2;
        lineCgst = taxAmount / 2;
        lineSgst = taxAmount / 2;
      }
      breakdown.push({
        label: `${rate.name} (inclusive)`,
        rate: rate.rate,
        amount: roundMoney(taxAmount),
      });
    } else {
      const taxAmount = (item.amount * rate.rate) / 100;
      if (interState || rate.gstType === "IGST") {
        igst += taxAmount;
        lineIgst = taxAmount;
      } else {
        cgst += taxAmount / 2;
        sgst += taxAmount / 2;
        lineCgst = taxAmount / 2;
        lineSgst = taxAmount / 2;
      }
      breakdown.push({ label: rate.name, rate: rate.rate, amount: roundMoney(taxAmount) });
    }
    taxableAmount += lineTaxableAmount;
    lineTaxes.push({
      taxableAmount: roundMoney(lineTaxableAmount),
      cgst: roundMoney(lineCgst),
      sgst: roundMoney(lineSgst),
      igst: roundMoney(lineIgst),
      total: roundMoney(lineCgst + lineSgst + lineIgst),
    });
  }
  return {
    taxableAmount: roundMoney(taxableAmount),
    cgst: roundMoney(cgst),
    sgst: roundMoney(sgst),
    igst: roundMoney(igst),
    total: roundMoney(cgst + sgst + igst),
    breakdown,
    lines: lineTaxes,
  };
}
