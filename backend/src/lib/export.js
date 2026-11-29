import { createTextPdf } from "./pdf.js";

export function toCsv(rows) {
  if (rows.length === 0) {
    return "no_data";
  }
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value) => {
    if (value === null || value === undefined) {
      return "";
    }
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    headers.map(cell).join(","),
    ...rows.map((row) => headers.map((header) => cell(row[header])).join(",")),
  ].join("\r\n");
}

export function csvResponse(res, rows, filename) {
  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
  res.send(toCsv(rows));
}

function columnLabel(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function cellText(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Build fixed-width text lines so a table fits a printed A4 report. */
export function tableToLines(title, rows, generatedAt = new Date()) {
  const lines = [String(title), `Generated: ${generatedAt.toISOString().slice(0, 10)}`, ""];
  if (rows.length === 0) {
    lines.push("No data available.");
    return lines;
  }
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const widths = headers.map((header) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, cellText(row[header]).length),
      columnLabel(header).length,
    );
    return Math.min(Math.max(longest, 4), 24);
  });
  const fit = (value, width) => {
    const text = cellText(value);
    return text.length > width ? `${text.slice(0, Math.max(width - 1, 1))}~` : text.padEnd(width);
  };
  lines.push(headers.map((header, index) => fit(columnLabel(header), widths[index])).join("  "));
  lines.push(widths.map((width) => "-".repeat(width)).join("  "));
  for (const row of rows) {
    lines.push(headers.map((header, index) => fit(row[header], widths[index])).join("  "));
  }
  return lines;
}

export function pdfResponse(res, rows, filename, title) {
  const pdf = createTextPdf(tableToLines(title, rows));
  res.status(200);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}.pdf"`);
  res.send(pdf);
}

/** Dispatch a report response based on the requested export format. */
export function reportResponse(req, res, rows, filename, title) {
  if (req.query.export === "csv") {
    csvResponse(res, rows, filename);
    return true;
  }
  if (req.query.export === "pdf") {
    pdfResponse(res, rows, filename, title);
    return true;
  }
  return false;
}
