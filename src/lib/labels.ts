import type { Priority, Role, TaskStatus } from "@/lib/types";

export const statusLabels: Record<TaskStatus, string> = {
  pending: "待推进",
  in_progress: "进行中",
  waiting_external: "待他人反馈",
  waiting_leader: "待领导决策",
  risk: "存在风险",
  completed: "已完成",
  paused: "暂缓",
  cancelled: "取消",
};

export const priorityLabels: Record<Priority, string> = {
  low: "低",
  medium: "中",
  high: "高",
  urgent: "紧急",
};

export const roleLabels: Record<Role, string> = {
  admin: "管理员",
  leader: "部门领导",
  member: "部门成员",
  viewer: "查看人员",
};

export const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({ value, label }));
export const priorityOptions = Object.entries(priorityLabels).map(([value, label]) => ({ value, label }));
