import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const bucketName = process.env.NEXT_PUBLIC_STORAGE_BUCKET || "task-attachments";
const maxFileSize = 50 * 1024 * 1024;

function safeFileName(name: string) {
  return name.replace(/[^\w.\-\u4e00-\u9fa5]+/g, "_");
}

export async function POST(request: Request) {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 501 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const taskId = String(form.get("taskId") || "");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file." }, { status: 400 });
  }
  if (!taskId) {
    return NextResponse.json({ error: "Missing taskId." }, { status: 400 });
  }
  if (file.size > maxFileSize) {
    return NextResponse.json({ error: "File is larger than 50MB." }, { status: 413 });
  }

  const storagePath = `${taskId}/${Date.now()}-${safeFileName(file.name)}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await supabaseAdmin.storage.from(bucketName).upload(storagePath, buffer, {
    cacheControl: "3600",
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    storagePath,
    fileName: file.name,
    fileType: file.type || "application/octet-stream",
    fileSize: file.size,
  });
}
