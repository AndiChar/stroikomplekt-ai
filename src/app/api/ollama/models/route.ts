import { NextResponse } from "next/server";

export async function GET() {
  try {
    const res = await fetch("http://localhost:11434/api/tags", {
      cache: "no-store",
    });
    if (!res.ok) return NextResponse.json({ models: [], online: false });
    const data = await res.json();
    const models = (data.models || []).map((m: { name: string }) => m.name);
    return NextResponse.json({ models, online: true });
  } catch {
    return NextResponse.json({ models: [], online: false });
  }
}
