import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";


export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "Файл не передан" }, { status: 400 });
    }

    const name = file.name || "document";
    const lower = name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    let text = "";

    if (lower.endsWith(".pdf")) {
      try {
        const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer));
        const result = await extractText(pdf, { mergePages: true });
        text = Array.isArray(result.text)
          ? result.text.join("\n")
          : String(result.text || "");
      } catch (e) {
        return NextResponse.json(
          { error: "Не удалось прочитать PDF: " + (e instanceof Error ? e.message : "ошибка") },
          { status: 422 }
        );
      }
    } else if (lower.endsWith(".docx")) {
      try {
        const res = await mammoth.extractRawText({ buffer });
        text = res.value || "";
      } catch (e) {
        return NextResponse.json(
          { error: "Не удалось прочитать DOCX: " + (e instanceof Error ? e.message : "ошибка") },
          { status: 422 }
        );
      }
    } else {
      text = await file.text();
    }

    text = text.replace(/\r\n/g, "\n").trim();
    if (!text) {
      return NextResponse.json(
        { error: "В документе не найден текст (возможно, это скан без OCR)" },
        { status: 422 }
      );
    }

    return NextResponse.json({
      name,
      size: file.size,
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
