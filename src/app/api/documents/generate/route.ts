import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import JSZip from "jszip";

type Item = { name: string; unit: string; qty: number; price: number; sum: number };

type ObjectMeta = {
  name: string;
  address: string;
  customer: string;
  contractor: string;
  contractNumber: string;
  contractDate: string;
  actNumber: string;
  letterNumber: string;
  city: string;
  directorName: string;
  customerSignatory: string;
};

const FONT = "Times New Roman";
const border = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
const borders = { top: border, bottom: border, left: border, right: border };

function p(text: string, opts?: { bold?: boolean; align?: "left" | "center" | "right" | "justify"; size?: number }) {
  return new Paragraph({
    alignment:
      opts?.align === "center"
        ? AlignmentType.CENTER
        : opts?.align === "right"
        ? AlignmentType.RIGHT
        : opts?.align === "justify"
        ? AlignmentType.JUSTIFIED
        : AlignmentType.LEFT,
    spacing: { after: 120 },
    children: [new TextRun({ text, bold: opts?.bold, font: FONT, size: opts?.size ?? 24 })],
  });
}

function makeCell(text: string, opts?: { bold?: boolean; align?: "left" | "center" | "right"; width?: number }) {
  return new TableCell({
    borders,
    width: opts?.width ? { size: opts.width, type: WidthType.DXA } : undefined,
    children: [
      new Paragraph({
        alignment:
          opts?.align === "right"
            ? AlignmentType.RIGHT
            : opts?.align === "center"
            ? AlignmentType.CENTER
            : AlignmentType.LEFT,
        spacing: { before: 60, after: 60 },
        children: [new TextRun({ text, bold: opts?.bold, font: FONT, size: 20 })],
      }),
    ],
  });
}

function fmt(n: number) {
  return n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function buildItemsTable(items: Item[], withPrice: boolean) {
  const headerCells = withPrice
    ? [
        makeCell("№", { bold: true, align: "center", width: 600 }),
        makeCell("Наименование материалов", { bold: true, align: "center", width: 4200 }),
        makeCell("Ед. изм.", { bold: true, align: "center", width: 1000 }),
        makeCell("Кол-во", { bold: true, align: "center", width: 1000 }),
        makeCell("Цена, руб.", { bold: true, align: "center", width: 1300 }),
        makeCell("Сумма, руб.", { bold: true, align: "center", width: 1500 }),
      ]
    : [
        makeCell("№", { bold: true, align: "center", width: 600 }),
        makeCell("Наименование материалов", { bold: true, align: "center", width: 4800 }),
        makeCell("Ед. изм.", { bold: true, align: "center", width: 1200 }),
        makeCell("Кол-во", { bold: true, align: "center", width: 1200 }),
      ];

  const rows: TableRow[] = [new TableRow({ children: headerCells })];
  items.forEach((it, idx) => {
    const cells = withPrice
      ? [
          makeCell(String(idx + 1), { align: "center", width: 600 }),
          makeCell(it.name, { width: 4200 }),
          makeCell(it.unit, { align: "center", width: 1000 }),
          makeCell(String(it.qty), { align: "right", width: 1000 }),
          makeCell(fmt(it.price), { align: "right", width: 1300 }),
          makeCell(fmt(it.sum), { align: "right", width: 1500 }),
        ]
      : [
          makeCell(String(idx + 1), { align: "center", width: 600 }),
          makeCell(it.name, { width: 4800 }),
          makeCell(it.unit, { align: "center", width: 1200 }),
          makeCell(String(it.qty), { align: "right", width: 1200 }),
        ];
    rows.push(new TableRow({ children: cells }));
  });

  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows });
}

async function generateAtg(meta: ObjectMeta, items: Item[]): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          p("АКТ ТЕХНИЧЕСКОЙ ГОТОВНОСТИ ОБЪЕКТА", { bold: true, align: "center", size: 28 }),
          p(`№ ${meta.actNumber}`, { align: "center" }),
          p(`${meta.city}, «___» __________ 2026 г.`, { align: "right" }),
          p(""),
          p(`Объект: ${meta.name}`),
          p(`Адрес: ${meta.address}`),
          p(`Заказчик: ${meta.customer}`),
          p(`Подрядчик: ${meta.contractor}`),
          p(`Договор подряда: № ${meta.contractNumber} от ${meta.contractDate}`),
          p(""),
          p("Настоящий акт составлен о том, что строительно-монтажные работы по объекту выполнены в полном объёме в соответствии с проектной документацией и договором. Перечень использованных материалов приведён в таблице:", { align: "justify" }),
          p(""),
          buildItemsTable(items, false),
          p(""),
          p("Заключение комиссии: объект готов к вводу в эксплуатацию / передаче заказчику.", { align: "justify" }),
          p(""),
          p("Подписи сторон:"),
          p(`От Подрядчика: ${meta.directorName} __________________`),
          p(`От Заказчика: ${meta.customerSignatory} __________________`),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

async function generateLetter(meta: ObjectMeta, items: Item[]): Promise<Buffer> {
  const totalQty = items.reduce((acc, it) => acc + it.qty, 0);
  const doc = new Document({
    sections: [
      {
        children: [
          p(`Исх. № ${meta.letterNumber} от «___» __________ 2026 г.`, { align: "right" }),
          p(`Кому: ${meta.customer}`),
          p(`От: ${meta.contractor}`),
          p(""),
          p("ПИСЬМО О ЗАВЕРШЕНИИ СТРОИТЕЛЬНО-МОНТАЖНЫХ РАБОТ", { bold: true, align: "center", size: 28 }),
          p(""),
          p("Уважаемые коллеги!"),
          p(`Сообщаем, что строительно-монтажные работы (СМР) по объекту «${meta.name}» (адрес: ${meta.address}) выполнены в полном объёме в соответствии с договором № ${meta.contractNumber} от ${meta.contractDate}.`, { align: "justify" }),
          p(`Общее количество использованных позиций материалов: ${items.length} (суммарный объём: ${totalQty}). Техническая готовность объекта подтверждена Актом технической готовности № ${meta.actNumber}.`, { align: "justify" }),
          p("Приложение: Акт технической готовности объекта № " + meta.actNumber + " на ___ л.", { align: "justify" }),
          p(""),
          p(`Генеральный директор ${meta.contractor}`),
          p(`${meta.directorName} __________________`),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

async function generateEstimate(meta: ObjectMeta, items: Item[], includeVat: boolean): Promise<Buffer> {
  const subtotal = items.reduce((acc, it) => acc + (it.sum || it.qty * it.price), 0);
  const vat = includeVat ? +(subtotal * 0.2).toFixed(2) : 0;
  const total = +(subtotal + vat).toFixed(2);

  const children: (Paragraph | Table)[] = [
    p("СМЕТА ПО МАТЕРИАЛАМ", { bold: true, align: "center", size: 28 }),
    p(`на объекте: ${meta.name}`, { align: "center" }),
    p(`Основание: ведомость материалов / АТГ № ${meta.actNumber} от ${meta.contractDate}`, { align: "center" }),
    p(""),
    buildItemsTable(items, true),
    p(""),
    p(`Итого по материалам: ${fmt(subtotal)} руб.`, { align: "right", bold: true }),
  ];
  if (includeVat) children.push(p(`НДС 20%: ${fmt(vat)} руб.`, { align: "right" }));
  children.push(p(`ВСЕГО к оплате: ${fmt(total)} руб.`, { align: "right", bold: true }));
  children.push(p(""));
  children.push(p(`Заказчик: ${meta.customer}`));
  children.push(p(`Подрядчик: ${meta.contractor}`));
  children.push(p(`Составил: ${meta.directorName} __________________`));

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { type, objectMeta, items, includeVat } = body as {
      type: "atg" | "letter" | "estimate" | "zip";
      objectMeta: ObjectMeta;
      items: Item[];
      includeVat?: boolean;
    };

    if (!objectMeta || !Array.isArray(items) || items.length === 0) {
      return new Response("Не переданы метаданные объекта или таблица материалов", { status: 400 });
    }

    const safeName = (objectMeta.name || "object").replace(/[^\wа-яА-ЯёЁ-]+/g, "_").slice(0, 25);
    const makeResp = (buf: Buffer | Uint8Array, filename: string, mime: string) =>
      new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": mime,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        },
      });

    if (type === "atg") {
      return makeResp(await generateAtg(objectMeta, items), `АТГ_${objectMeta.actNumber || safeName}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }
    if (type === "letter") {
      return makeResp(await generateLetter(objectMeta, items), `Письмо_СМР_${objectMeta.letterNumber || safeName}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }
    if (type === "estimate") {
      return makeResp(await generateEstimate(objectMeta, items, Boolean(includeVat)), `Смета_${safeName}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }
    if (type === "zip") {
      const zip = new JSZip();
      zip.file(`АТГ_${objectMeta.actNumber || safeName}.docx`, await generateAtg(objectMeta, items));
      zip.file(`Письмо_СМР_${objectMeta.letterNumber || safeName}.docx`, await generateLetter(objectMeta, items));
      zip.file(`Смета_${safeName}.docx`, await generateEstimate(objectMeta, items, Boolean(includeVat)));
      const content = await zip.generateAsync({ type: "uint8array" });
      return makeResp(content, `Пакет_документов_${safeName}.zip`, "application/zip");
    }

    return new Response("Неизвестный тип документа", { status: 400 });
  } catch (err) {
    return new Response("Ошибка генерации документа: " + (err instanceof Error ? err.message : "неизвестно"), { status: 500 });
  }
}
