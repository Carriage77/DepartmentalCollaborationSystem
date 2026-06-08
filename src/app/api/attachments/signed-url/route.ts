import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const bucketName = process.env.NEXT_PUBLIC_STORAGE_BUCKET || "task-attachments";

export async function GET(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 501 });
  }
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");
  if (!path) {
    return NextResponse.json({ error: "Missing path." }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.storage.from(bucketName).createSignedUrl(path, 60 * 5);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ signedUrl: data.signedUrl });
}
