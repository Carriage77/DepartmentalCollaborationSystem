import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Task } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | null) {
  if (!value) return "无明确日期";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function daysBetween(dateA: string, dateB = todayKey()) {
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  return Math.ceil((a - b) / 86_400_000);
}

export function isTaskOverdue(task: Task, now = todayKey()) {
  if (!task.deadline || ["completed", "cancelled", "paused"].includes(task.status)) {
    return false;
  }
  return daysBetween(task.deadline, now) < 0;
}

export function isDueToday(task: Task, now = todayKey()) {
  return Boolean(task.deadline && daysBetween(task.deadline, now) === 0);
}

export function isDueSoon(task: Task, now = todayKey()) {
  if (!task.deadline || ["completed", "cancelled"].includes(task.status)) return false;
  const diff = daysBetween(task.deadline, now);
  return diff > 0 && diff <= 3;
}

export function isLongUnupdated(task: Task, now = todayKey()) {
  const diff = daysBetween(now, task.updated_at.slice(0, 10));
  return diff > 7;
}

export function normalizeDateInput(value: unknown) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    const date = new Date(Math.round((value - 25569) * 86_400_000));
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  const match = text.match(/(20\d{2})[./年-]?\s*(\d{1,2})[./月-]?\s*(\d{1,2})/);
  if (!match) return null;
  const [, y, m, d] = match;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export function parseDeadlineText(value: unknown) {
  const raw = value ? String(value).trim() : "";
  const lower = raw.toLowerCase();
  const deadline = normalizeDateInput(value);
  if (deadline) {
    return { deadline, deadline_text: raw, priorityHint: undefined as "urgent" | undefined };
  }
  if (!raw) {
    return { deadline: null, deadline_text: "待确认", priorityHint: undefined as "urgent" | undefined };
  }
  if (["asap", "尽快", "紧急"].some((keyword) => lower.includes(keyword))) {
    return { deadline: null, deadline_text: raw, priorityHint: "urgent" as const };
  }
  if (["持续跟进", "长期", "长期跟进"].some((keyword) => raw.includes(keyword))) {
    return { deadline: null, deadline_text: raw, priorityHint: undefined as "urgent" | undefined };
  }
  return { deadline: null, deadline_text: raw || "待确认", priorityHint: undefined as "urgent" | undefined };
}

export function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
}
