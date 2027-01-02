import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import * as XLSX from "xlsx";

type ParsedItem = { name: string; unit: string; qty: number; price: number; sum: number };

function detectFormat(name: string, mime: string) {
  const lower = (name || "").toLowerCase();
  const ext = lower.includes(".") ? lower.split(".").pop() || "" : "";

  if (["xlsx", "xls", "ods"].includes(ext)) {
    return { ext, detectedFormat: ext, parseMode: "xlsx", supported: true, warning: null as string | null };
  }
  if (["csv", "tsv"].includes(ext)) {
    return { ext, detectedFormat: ext, parseMode: "csv", supported: true, warning: null as string | null };
  }
  if (ext === "pdf") {
    return { ext, detectedFormat: "pdf", parseMode: "pdf", supported: true, warning: null as string | null };
  }
  if (ext === "docx") {
    return { ext, detectedFormat: "docx", parseMode: "docx", supported: true, warning: null as string | null };
  }
  if (["txt", "md", "json", "xml", "html", "htm", "log", "js", "ts", "tsx", "py", "sql", "yaml", "yml"].includes(ext)) {
    return { ext, detectedFormat: ext || "text", parseMode: "text", supported: true, warning: null as string | null };
  }
  if (["doc", "odt", "rtf"].includes(ext)) {
    return {
      ext,
      detectedFormat: ext,
      parseMode: "unsupported",
      supported: false,
      warning: `Формат .${ext} не читается напрямую. Выбери «Текст» или сохрани файл как .docx`,
    };
  }
  if (["jpg", "jpeg", "png", "webp", "heic", "bmp", "tiff", "gif"].includes(ext) || mime.startsWith("image/")) {
    return {
      ext,
      detectedFormat: ext || "image",
      parseMode: "unsupported",
      supported: false,
      warning: "Это изображение/скан без OCR. Выбери другой файл (PDF/DOCX/XLSX/CSV/TXT) или режим «Текст»",
    };
  }
  return {
    ext,
    detectedFormat: ext || mime || "unknown",
    parseMode: "unsupported",
    supported: false,
    warning: `Формат .${ext || "unknown"} не распознан автоматически. Выбери нужный формат в списке`,
  };
}

function detectHeader(headers: string[]) {
  const norm = (s: string) => String(s || "").toLowerCase().trim();
  const find = (keys: string[], fallback: number) => {
    const idx = headers.findIndex((h) => keys.some((k) => norm(h).includes(k)));
    return idx >= 0 ? idx : fallback;
  };
  return {
    nameIdx: find(["наимен", "материал", "позиц", "описан", "работ"], 0),
    unitIdx: find(["ед", "единиц", "изм"], 1),
    qtyIdx: find(["кол", "количест", "объем", "объём"], 2),
    priceIdx: find(["цена", "стоимост", "расценк"], 3),
    sumIdx: find(["сумма", "итог", "всего"], 4),
  };
}

function decodeCsvBuffer(buffer: Buffer): string {
  const utf8 = buffer.toString("utf8");
  if (!utf8.includes("\uFFFD")) return utf8;
  try {
    return new TextDecoder("windows-1251").decode(buffer);
  } catch {
    return utf8;
  }
}

function parseSpreadsheet(buffer: Buffer, isCsv: boolean) {
  const wb = isCsv
    ? XLSX.read(decodeCsvBuffer(buffer), { type: "string" })
    : XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rawRows: (string | number)[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawRows.length, 20); i++) {
    const r = rawRows[i] || [];
    const nonEmpty = r.filter((c) => String(c).trim() !== "");
    if (nonEmpty.length >= 3) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rawRows[headerRowIdx] || []).map((c) => String(c).trim());
  const map = detectHeader(headers);
  const items: ParsedItem[] = [];

  const parseNum = (v: unknown) => {
    if (typeof v === "number") return v;
    const cleaned = String(v ?? "").replace(/\s/g, "").replace(",", ".").replace(/[^\d.-]/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  for (let i = headerRowIdx + 1; i < rawRows.length; i++) {
    const r = rawRows[i] || [];
    const rowName = String(r[map.nameIdx] ?? "").trim();
    if (!rowName) continue;
    const low = rowName.toLowerCase();
    if (low.includes("итог") || low.includes("всего")) continue;

    const unit = String(r[map.unitIdx] ?? "").trim();
    const qty = parseNum(r[map.qtyIdx]);
    const price = parseNum(r[map.priceIdx]);
    const sumRaw = parseNum(r[map.sumIdx]);
    const sum = sumRaw > 0 ? sumRaw : +(qty * price).toFixed(2);
    items.push({ name: rowName, unit, qty, price, sum });
  }

  const text = [
    headers.join(" | "),
    ...items.map((it) => `${it.name} | ${it.unit} | ${it.qty} | ${it.price} | ${it.sum}`),
  ].join("\n");

  return { headers, items, text };
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const forceFormat = String(formData.get("forceFormat") || "auto").toLowerCase();

    if (!file) {
      return NextResponse.json({ error: "Файл не передан" }, { status: 400 });
    }

    const name = file.name || "document";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const detected = detectFormat(name, file.type || "");

    const mode = forceFormat !== "auto" ? forceFormat : detected.parseMode;

    let text = "";
    let headers: string[] = [];
    let items: ParsedItem[] = [];
    let supported = detected.supported;
    let warning: string | null = detected.warning;
    let parseModeUsed = mode;

    try {
      if (mode === "xlsx" || mode === "csv") {
        const parsed = parseSpreadsheet(buffer, mode === "csv");
        headers = parsed.headers;
        items = parsed.items;
        text = parsed.text;
        supported = true;
        warning = null;
      } else if (mode === "pdf") {
        const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer));
        const result = await extractText(pdf, { mergePages: true });
        text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
        supported = true;
        warning = null;
      } else if (mode === "docx") {
        const res = await mammoth.extractRawText({ buffer });
        text = res.value || "";
        supported = true;
        warning = null;
      } else if (mode === "text") {
        text = buffer.toString("utf8");
        supported = true;
        warning = null;
      } else {
        supported = false;
        warning = detected.warning || "Формат не поддерживается напрямую. Выбери нужный формат в списке.";
        parseModeUsed = "unsupported";
      }
    } catch (e) {
      supported = false;
      warning =
        "Не удалось прочитать в выбранном формате (" +
        mode +
        "). Попробуй другой формат. " +
        (e instanceof Error ? e.message : "");
      parseModeUsed = "unsupported";
    }

    text = text.replace(/\r\n/g, "\n").trim();

    return NextResponse.json({
      name,
      size: file.size,
      mime: file.type || "",
      ext: detected.ext,
      detectedFormat: detected.detectedFormat,
      parseMode: parseModeUsed,
      supported,
      warning,
      headers,
      items,
      text,
      chars: text.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Ошибка обработки документа: " + (err instanceof Error ? err.message : "неизвестно") },
      { status: 500 }
    );
  }
}
