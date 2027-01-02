import { NextResponse } from "next/server";
import objectHistory from "@/data/objectHistory.json";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.json({ error: "Не указан шифр объекта" }, { status: 400 });
  }

  const obj = objectHistory.find((o) => o.code === code);

  if (!obj) {
    return NextResponse.json({ error: "Объект не найден" }, { status: 404 });
  }

  return NextResponse.json({ object: obj });
}