import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const bucketName = process.env.NEXT_PUBLIC_STORAGE_BUCKET || "task-attachments";

export async function DELETE(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 501 });
  }
  const { path } = (await request.json()) as { path?: string };
  if (!path) {
    return NextResponse.json({ error: "Missing path." }, { status: 400 });
  }
  const { error } = await supabaseAdmin.storage.from(bucketName).remove([path]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
