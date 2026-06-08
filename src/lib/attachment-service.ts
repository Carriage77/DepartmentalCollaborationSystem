"use client";

import { addAttachment, deleteAttachment } from "@/lib/local-store";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Attachment } from "@/lib/types";

const bucketName = process.env.NEXT_PUBLIC_STORAGE_BUCKET || "task-attachments";
const maxLocalFileSize = 3 * 1024 * 1024;

function safeFileName(name: string) {
  return name.replace(/[^\w.\-\u4e00-\u9fa5]+/g, "_");
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function uploadTaskAttachment({
  taskId,
  file,
  uploadedBy,
}: {
  taskId: string;
  file: File;
  uploadedBy: string;
}) {
  if (!file.name) throw new Error("文件名无效");

  if (isSupabaseConfigured) {
    const form = new FormData();
    form.append("taskId", taskId);
    form.append("file", file);
    const response = await fetch("/api/attachments/upload", {
      method: "POST",
      body: form,
    });
    if (response.ok) {
      const result = (await response.json()) as {
        storagePath: string;
        fileName: string;
        fileType: string;
        fileSize: number;
      };
      return addAttachment({
        task_id: taskId,
        file_name: result.fileName,
        file_url: result.storagePath,
        file_type: result.fileType,
        file_size: result.fileSize,
        storage_path: result.storagePath,
        storage_provider: "supabase",
        uploaded_by: uploadedBy,
      });
    }
    if (response.status !== 501) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || "附件上传到 Supabase 失败");
    }
  }

  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session) {
      const storagePath = `${taskId}/${Date.now()}-${safeFileName(file.name)}`;
      const upload = await supabase.storage.from(bucketName).upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || "application/octet-stream",
      });
      if (upload.error) throw upload.error;

      const attachment = addAttachment({
        task_id: taskId,
        file_name: file.name,
        file_url: storagePath,
        file_type: file.type || "application/octet-stream",
        file_size: file.size,
        storage_path: storagePath,
        storage_provider: "supabase",
        uploaded_by: uploadedBy,
      });
      return attachment;
    }
  }

  if (file.size > maxLocalFileSize) {
    throw new Error("本地演示模式单个附件不能超过 3MB。配置 Supabase 登录后可上传更大文件。");
  }
  const dataUrl = await readAsDataUrl(file);
  return addAttachment({
    task_id: taskId,
    file_name: file.name,
    file_url: dataUrl,
    file_type: file.type || "application/octet-stream",
    file_size: file.size,
    storage_provider: "local",
    uploaded_by: uploadedBy,
  });
}

export async function openAttachment(attachment: Attachment) {
  if (attachment.storage_provider === "supabase" && attachment.storage_path) {
    const response = await fetch(`/api/attachments/signed-url?path=${encodeURIComponent(attachment.storage_path)}`);
    if (response.ok) {
      const data = (await response.json()) as { signedUrl: string };
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (supabase) {
      const signed = await supabase.storage.from(bucketName).createSignedUrl(attachment.storage_path, 60 * 5);
      if (signed.error) throw signed.error;
      window.open(signed.data.signedUrl, "_blank", "noopener,noreferrer");
      return;
    }
    throw new Error("无法生成附件下载链接");
  }
  if (attachment.file_url) {
    window.open(attachment.file_url, "_blank", "noopener,noreferrer");
    return;
  }
}

export async function removeTaskAttachment(attachment: Attachment) {
  if (attachment.storage_provider === "supabase" && attachment.storage_path) {
    const response = await fetch("/api/attachments/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: attachment.storage_path }),
    });
    if (!response.ok && supabase) {
      await supabase.storage.from(bucketName).remove([attachment.storage_path]);
    }
  }
  deleteAttachment(attachment.id);
}

export function formatFileSize(size?: number) {
  if (!size) return "-";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
