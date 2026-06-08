"use client";

import type {
  AppData,
  ParticipantRole,
  ParticipantStatus,
  ProcessNodeStatus,
  Profile,
  Task,
  TaskParticipant,
  TaskProcessEdge,
  TaskProcessNode,
} from "@/lib/types";
import { daysBetween, makeId, todayKey } from "@/lib/utils";

export const defaultProcessTemplate = ["资料准备", "内部处理", "领导确认", "外部反馈", "完成归档"];

const terminalTaskStatuses = ["completed", "cancelled", "paused"];

export function normalizeProcessData(data: AppData): AppData {
  data.taskParticipants ??= [];
  data.taskProcessNodes ??= [];
  data.taskProcessEdges ??= [];
  data.taskParticipants = dedupeParticipants(data.taskParticipants);

  let changed = false;
  for (const task of data.tasks) {
    changed = ensureTaskProcess(data, task, { legacySingleNode: true }) || changed;
  }
  return data;
}

export function ensureTaskProcess(
  data: AppData,
  task: Task,
  options: { legacySingleNode?: boolean; defaultAssigneeIds?: string[] } = {},
) {
  let changed = false;
  const now = new Date().toISOString();
  const participantUserIds = new Set(data.taskParticipants.filter((item) => item.task_id === task.id).map((item) => item.user_id));

  if (!participantUserIds.has(task.owner_id)) {
    data.taskParticipants.push(makeParticipant(task, task.owner_id, "lead", now, task.status === "completed" ? "completed" : "in_progress"));
    participantUserIds.add(task.owner_id);
    changed = true;
  }

  const defaultAssignees = options.defaultAssigneeIds?.length
    ? options.defaultAssigneeIds
    : [task.owner_id, ...task.collaborator_ids];
  for (const userId of defaultAssignees) {
    if (!participantUserIds.has(userId)) {
      data.taskParticipants.push(makeParticipant(task, userId, userId === task.owner_id ? "lead" : "collaborator", now));
      participantUserIds.add(userId);
      changed = true;
    }
  }

  const existingNodes = getTaskNodes(data, task.id);
  if (existingNodes.length === 0) {
    const titles = options.legacySingleNode ? ["事项推进"] : defaultProcessTemplate;
    const nodes = titles.map((title, index) => makeProcessNode(task, title, index, defaultAssignees, now, titles.length === 1));
    data.taskProcessNodes.push(...nodes);
    for (let index = 0; index < nodes.length - 1; index += 1) {
      data.taskProcessEdges.push(makeProcessEdge(task.id, nodes[index].id, nodes[index + 1].id, now));
    }
    changed = true;
  }

  return changed;
}

export function createDefaultProcessForTask(data: AppData, task: Task, responsibleIds: string[]) {
  ensureTaskProcess(data, task, { legacySingleNode: false, defaultAssigneeIds: uniqueIds([task.owner_id, ...responsibleIds, ...task.collaborator_ids]) });
}

export function replaceTaskParticipants(
  data: AppData,
  task: Task,
  responsibleIds: string[],
  collaboratorIds: string[],
  reviewerIds: string[] = [],
) {
  const now = new Date().toISOString();
  const nextByUser = new Map<string, ParticipantRole>();
  nextByUser.set(task.owner_id, "lead");
  for (const id of responsibleIds) if (id !== task.owner_id) nextByUser.set(id, "responsible");
  for (const id of collaboratorIds) if (!nextByUser.has(id)) nextByUser.set(id, "collaborator");
  for (const id of reviewerIds) if (!nextByUser.has(id)) nextByUser.set(id, "reviewer");

  const existing = data.taskParticipants.filter((item) => item.task_id === task.id);
  data.taskParticipants = data.taskParticipants.filter((item) => item.task_id !== task.id);
  for (const [userId, role] of nextByUser) {
    const old = existing.find((item) => item.user_id === userId);
    data.taskParticipants.push({
      ...(old ?? makeParticipant(task, userId, role, now)),
      role,
      updated_at: now,
    });
  }
}

export function getTaskNodes(data: AppData, taskId: string) {
  return data.taskProcessNodes
    .filter((node) => node.task_id === taskId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function getTaskParticipants(data: AppData, taskId: string) {
  return data.taskParticipants.filter((participant) => participant.task_id === taskId);
}

export function getTaskFlowSummary(data: AppData, task: Task) {
  const nodes = getTaskNodes(data, task.id);
  const total = nodes.length;
  const completed = nodes.filter((node) => node.status === "completed" || node.status === "skipped").length;
  const blocked = nodes.some((node) => node.status === "blocked" || isNodeOverdue(node));
  const active = nodes.find((node) => node.status === "active" || node.status === "blocked") ?? nodes.find((node) => node.status === "pending");
  return {
    total,
    completed,
    percent: total ? Math.round((completed / total) * 100) : 0,
    blocked,
    currentNode: active,
    nodes,
  };
}

export function getParticipantProgress(data: AppData, task: Task) {
  const nodes = getTaskNodes(data, task.id);
  const participants = getTaskParticipants(data, task.id);
  return participants.map((participant) => {
    const profile = data.profiles.find((item) => item.id === participant.user_id);
    const assignedNodes = nodes.filter((node) => node.assignee_ids.includes(participant.user_id));
    const completed = assignedNodes.filter((node) => node.status === "completed" || node.status === "skipped").length;
    const overdue = assignedNodes.filter((node) => isNodeOverdue(node)).length;
    const currentNode =
      assignedNodes.find((node) => node.status === "active" || node.status === "blocked") ??
      assignedNodes.find((node) => node.status === "pending");
    return {
      participant,
      profile,
      assignedNodes,
      completed,
      overdue,
      currentNode,
      percent: assignedNodes.length ? Math.round((completed / assignedNodes.length) * 100) : participant.progress_percent,
    };
  });
}

export function updateNodeStatus(data: AppData, task: Task, nodeId: string, nextStatus: ProcessNodeStatus) {
  const now = new Date().toISOString();
  const node = data.taskProcessNodes.find((item) => item.id === nodeId && item.task_id === task.id);
  if (!node) return null;
  const oldStatus = node.status;
  node.status = nextStatus;
  node.updated_at = now;
  node.completed_at = nextStatus === "completed" ? now : null;

  if (nextStatus === "completed") {
    activateNextNodes(data, task.id, node.id, now);
  }

  syncParticipantStatus(data, task);
  syncTaskStatusFromNodes(data, task);
  return { node, oldStatus };
}

export function isNodeOverdue(node: TaskProcessNode, now = todayKey()) {
  if (!node.due_date || ["completed", "skipped"].includes(node.status)) return false;
  return daysBetween(node.due_date, now) < 0;
}

export function nodeStatusTone(status: ProcessNodeStatus, overdue = false): "neutral" | "green" | "yellow" | "red" | "blue" | "teal" {
  if (overdue || status === "blocked") return "red";
  if (status === "completed" || status === "skipped") return "green";
  if (status === "active") return "blue";
  return "neutral";
}

export function participantRoleLabel(role: ParticipantRole) {
  return {
    lead: "牵头",
    responsible: "责任",
    collaborator: "协办",
    reviewer: "审核",
  }[role];
}

export function participantStatusLabel(status: ParticipantStatus) {
  return {
    pending: "待处理",
    in_progress: "进行中",
    blocked: "卡住",
    completed: "已完成",
  }[status];
}

export function processNodeStatusLabel(status: ProcessNodeStatus) {
  return {
    pending: "待推进",
    active: "进行中",
    blocked: "卡住",
    completed: "已完成",
    skipped: "已跳过",
  }[status];
}

export function canUserSeeTaskByProcess(data: AppData, task: Task, profile: Profile) {
  if (task.owner_id === profile.id || task.collaborator_ids.includes(profile.id) || task.created_by === profile.id) return true;
  if (data.taskParticipants.some((item) => item.task_id === task.id && item.user_id === profile.id)) return true;
  return data.taskProcessNodes.some((node) => node.task_id === task.id && node.assignee_ids.includes(profile.id));
}

function makeParticipant(task: Task, userId: string, role: ParticipantRole, now: string, status?: ParticipantStatus): TaskParticipant {
  const completed = task.status === "completed";
  return {
    id: makeId("participant"),
    task_id: task.id,
    user_id: userId,
    role,
    status: status ?? (completed ? "completed" : "pending"),
    progress_percent: completed ? 100 : 0,
    current_note: task.progress_summary,
    due_date: task.deadline,
    completed_at: completed ? task.completed_at ?? now : null,
    created_at: now,
    updated_at: now,
  };
}

function makeProcessNode(task: Task, title: string, index: number, assigneeIds: string[], now: string, legacySingleNode = false): TaskProcessNode {
  const completed = task.status === "completed";
  const firstActive = !completed && index === 0;
  return {
    id: makeId("node"),
    task_id: task.id,
    title,
    description: legacySingleNode ? task.description : "",
    status: completed ? "completed" : firstActive ? "active" : "pending",
    assignee_ids: uniqueIds(assigneeIds.length ? assigneeIds : [task.owner_id]),
    sort_order: index + 1,
    due_date: task.deadline,
    completed_at: completed ? task.completed_at ?? now : null,
    created_at: now,
    updated_at: now,
  };
}

function makeProcessEdge(taskId: string, sourceId: string, targetId: string, now: string): TaskProcessEdge {
  return {
    id: makeId("edge"),
    task_id: taskId,
    source_node_id: sourceId,
    target_node_id: targetId,
    created_at: now,
  };
}

function activateNextNodes(data: AppData, taskId: string, sourceNodeId: string, now: string) {
  const edges = data.taskProcessEdges.filter((edge) => edge.task_id === taskId && edge.source_node_id === sourceNodeId);
  for (const edge of edges) {
    const target = data.taskProcessNodes.find((node) => node.id === edge.target_node_id);
    if (target && target.status === "pending") {
      target.status = "active";
      target.updated_at = now;
    }
  }
}

function syncParticipantStatus(data: AppData, task: Task) {
  const now = new Date().toISOString();
  const nodes = getTaskNodes(data, task.id);
  for (const participant of getTaskParticipants(data, task.id)) {
    const assignedNodes = nodes.filter((node) => node.assignee_ids.includes(participant.user_id));
    const completed = assignedNodes.filter((node) => node.status === "completed" || node.status === "skipped").length;
    const hasBlocked = assignedNodes.some((node) => node.status === "blocked" || isNodeOverdue(node));
    const hasActive = assignedNodes.some((node) => node.status === "active");
    participant.progress_percent = assignedNodes.length ? Math.round((completed / assignedNodes.length) * 100) : participant.progress_percent;
    participant.status = hasBlocked ? "blocked" : participant.progress_percent === 100 ? "completed" : hasActive ? "in_progress" : "pending";
    participant.completed_at = participant.status === "completed" ? participant.completed_at ?? now : null;
    participant.updated_at = now;
  }
}

function syncTaskStatusFromNodes(data: AppData, task: Task) {
  if (terminalTaskStatuses.includes(task.status)) return;
  const nodes = getTaskNodes(data, task.id);
  if (nodes.length === 0) return;
  const now = new Date().toISOString();
  if (nodes.every((node) => node.status === "completed" || node.status === "skipped")) {
    task.status = "completed";
    task.completed_at = task.completed_at ?? now;
  } else if (nodes.some((node) => node.status === "blocked" || isNodeOverdue(node))) {
    task.status = "risk";
  } else if (nodes.some((node) => node.status === "active")) {
    task.status = "in_progress";
  }
  task.updated_at = now;
}

function uniqueIds(ids: string[]) {
  return Array.from(new Set(ids.filter(Boolean)));
}

function dedupeParticipants(participants: TaskParticipant[]) {
  const priority: Record<ParticipantRole, number> = {
    lead: 0,
    responsible: 1,
    collaborator: 2,
    reviewer: 3,
  };
  const byTaskUser = new Map<string, TaskParticipant>();
  for (const participant of participants) {
    const key = `${participant.task_id}:${participant.user_id}`;
    const existing = byTaskUser.get(key);
    if (!existing || priority[participant.role] < priority[existing.role]) {
      byTaskUser.set(key, participant);
    }
  }
  return Array.from(byTaskUser.values());
}
