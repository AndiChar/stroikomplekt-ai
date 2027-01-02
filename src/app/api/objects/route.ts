import { NextResponse } from "next/server";
import objects from "@/data/objects.json";

export async function GET() {
  return NextResponse.json({ objects });
}
