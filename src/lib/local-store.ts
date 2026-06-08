"use client";

import { seedData } from "@/lib/seed-data";
import {
  canUserSeeTaskByProcess,
  createDefaultProcessForTask,
  getTaskFlowSummary,
  getTaskParticipants,
  normalizeProcessData,
  replaceTaskParticipants,
  updateNodeStatus,
} from "@/lib/process-flow";
import type {
  AppData,
  Attachment,
  Category,
  Comment,
  Priority,
  ProcessNodeStatus,
  Profile,
  Project,
  Task,
  TaskFilters,
  TaskRelation,
  TaskStatus,
  TaskUpdate,
} from "@/lib/types";
import { isTaskOverdue, makeId, parseDeadlineText, todayKey } from "@/lib/utils";

const DATA_KEY = "dcs_mvp_data_v1";
const USER_KEY = "dcs_mvp_current_user";

export type QuickSubtaskInput = {
  title: string;
  owner_id: string;
  deadline?: string | null;
};

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readCell(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") return value;
  }
  return "";
}

function normalizeComments(comments: Comment[]) {
  return comments.map((comment) => ({
    ...comment,
    parent_comment_id: comment.parent_comment_id ?? null,
    liked_by_user_ids: comment.liked_by_user_ids ?? [],
  }));
}

function normalizeProfiles(profiles: Profile[]) {
  return profiles.map((profile) => ({
    ...profile,
    real_name: profile.real_name ?? profile.name,
    nickname: profile.nickname ?? profile.name,
    phone: profile.phone ?? "",
  }));
}

function normalizeTaskRelations(relations: TaskRelation[]) {
  return relations
    .filter((relation) => relation.parent_task_id && relation.child_task_id && relation.parent_task_id !== relation.child_task_id)
    .map((relation, index) => ({
      ...relation,
      relation_type: "subtask" as const,
      dependency_type: "sequential" as const,
      sort_order: relation.sort_order ?? index + 1,
      updated_at: relation.updated_at ?? relation.created_at ?? new Date().toISOString(),
    }));
}

function collectCommentTreeIds(comments: Comment[], rootId: string) {
  const ids = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const comment of comments) {
      if (comment.parent_comment_id && ids.has(comment.parent_comment_id) && !ids.has(comment.id)) {
        ids.add(comment.id);
        changed = true;
      }
    }
  }
  return ids;
}

function hydrateData(raw?: Partial<AppData>) {
  const data: AppData = {
    ...cloneData(seedData),
    ...raw,
    projects: raw?.projects ?? cloneData(seedData.projects),
    categories: raw?.categories ?? cloneData(seedData.categories),
    profiles: normalizeProfiles(raw?.profiles ?? cloneData(seedData.profiles)),
    tasks: raw?.tasks ?? cloneData(seedData.tasks),
    updates: raw?.updates ?? cloneData(seedData.updates),
    taskParticipants: raw?.taskParticipants ?? [],
    taskProcessNodes: raw?.taskProcessNodes ?? [],
    taskProcessEdges: raw?.taskProcessEdges ?? [],
    taskRelations: normalizeTaskRelations(raw?.taskRelations ?? []),
    comments: normalizeComments(raw?.comments ?? []),
    attachments: raw?.attachments ?? [],
    collaborationRequests: raw?.collaborationRequests ?? [],
    points: raw?.points ?? [],
  };
  return normalizeProcessData(data);
}

export function getAppData(): AppData {
  if (typeof window === "undefined") return hydrateData(cloneData(seedData));
  const raw = window.localStorage.getItem(DATA_KEY);
  if (!raw) {
    const data = hydrateData(cloneData(seedData));
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return data;
  }
  try {
    const data = hydrateData(JSON.parse(raw) as Partial<AppData>);
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return data;
  } catch {
    const data = hydrateData(cloneData(seedData));
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return data;
  }
}

export function saveAppData(data: AppData) {
  window.localStorage.setItem(DATA_KEY, JSON.stringify(normalizeProcessData(data)));
}

export function resetDemoData() {
  saveAppData(hydrateData(cloneData(seedData)));
}

export function getCurrentUserId() {
  if (typeof window === "undefined") return "user_leader";
  return window.localStorage.getItem(USER_KEY) ?? "user_leader";
}

export function setCurrentUserId(userId: string) {
  window.localStorage.setItem(USER_KEY, userId);
}

export function getCurrentUser(data = getAppData()) {
  return data.profiles.find((user) => user.id === getCurrentUserId()) ?? data.profiles[1];
}

export function canSeeAllTasks(profile: Profile) {
  return profile.role === "admin" || profile.role === "leader";
}

export function visibleTasksForUser(tasks: Task[], profile: Profile) {
  if (canSeeAllTasks(profile)) return tasks;
  const data = getAppData();
  return tasks.filter((task) => canUserSeeTaskByProcess(data, task, profile));
}

export function canEditTask(task: Task, profile: Profile) {
  return canSeeAllTasks(profile) || task.owner_id === profile.id || task.created_by === profile.id;
}

export function getChildTaskRelations(data: AppData, parentTaskId: string) {
  return data.taskRelations
    .filter((relation) => relation.parent_task_id === parentTaskId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function getChildTasks(data: AppData, parentTaskId: string) {
  return getChildTaskRelations(data, parentTaskId)
    .map((relation) => ({
      relation,
      task: data.tasks.find((task) => task.id === relation.child_task_id),
    }))
    .filter((item): item is { relation: TaskRelation; task: Task } => Boolean(item.task));
}

export function wouldCreateTaskCycle(data: AppData, parentTaskId: string, childTaskId: string) {
  if (parentTaskId === childTaskId) return true;
  const visited = new Set<string>();
  const stack = [childTaskId];
  while (stack.length) {
    const current = stack.pop();
    if (!current || visited.has(current)) continue;
    if (current === parentTaskId) return true;
    visited.add(current);
    for (const relation of data.taskRelations.filter((item) => item.parent_task_id === current)) {
      stack.push(relation.child_task_id);
    }
  }
  return false;
}

export function getValidSubtaskIds(data: AppData, parentTaskId: string, childTaskIds: string[]) {
  const uniqueIds = Array.from(new Set(childTaskIds.filter(Boolean)));
  return uniqueIds.filter((childTaskId) => data.tasks.some((task) => task.id === childTaskId) && !wouldCreateTaskCycle(data, parentTaskId, childTaskId));
}

function replaceTaskRelations(data: AppData, parentTaskId: string, childTaskIds: string[]) {
  const now = new Date().toISOString();
  const validChildTaskIds = getValidSubtaskIds(data, parentTaskId, childTaskIds);
  const existing = data.taskRelations.filter((relation) => relation.parent_task_id === parentTaskId);
  data.taskRelations = data.taskRelations.filter((relation) => relation.parent_task_id !== parentTaskId);
  validChildTaskIds.forEach((childTaskId, index) => {
    const old = existing.find((relation) => relation.child_task_id === childTaskId);
    data.taskRelations.push({
      id: old?.id ?? makeId("relation"),
      parent_task_id: parentTaskId,
      child_task_id: childTaskId,
      sort_order: index + 1,
      relation_type: "subtask",
      dependency_type: "sequential",
      created_at: old?.created_at ?? now,
      updated_at: now,
    });
  });
}

function createQuickSubtasksForParent(data: AppData, parentTask: Task, quickSubtasks: QuickSubtaskInput[], createdBy: string) {
  const now = new Date().toISOString();
  const createdIds: string[] = [];
  for (const quick of quickSubtasks) {
    const title = quick.title.trim();
    if (!title || !quick.owner_id) continue;
    const childTask: Task = {
      id: makeId("task"),
      task_code: `TASK-${todayKey().replaceAll("-", "").slice(0, 6)}-${String(data.tasks.length + createdIds.length + 1).padStart(3, "0")}`,
      project_id: parentTask.project_id,
      category_id: parentTask.category_id,
      title,
      description: "",
      owner_id: quick.owner_id,
      collaborator_ids: [],
      priority: parentTask.priority,
      status: "pending",
      deadline: quick.deadline || null,
      deadline_text: quick.deadline || "待确认",
      is_key_task: false,
      need_leader_attention: false,
      risk_level: "none",
      progress_summary: "由主任务拆分生成，待补充进展。",
      created_by: createdBy,
      created_at: now,
      updated_at: now,
      completed_at: null,
    };
    data.tasks.unshift(childTask);
    replaceTaskParticipants(data, childTask, [quick.owner_id], [], []);
    createDefaultProcessForTask(data, childTask, [quick.owner_id]);
    data.updates.unshift({
      id: makeId("upd"),
      task_id: childTask.id,
      update_content: childTask.progress_summary,
      update_type: "progress",
      new_status: "pending",
      created_by: createdBy,
      created_at: now,
    });
    createdIds.push(childTask.id);
  }
  return createdIds;
}

export function applyTaskFilters(tasks: Task[], filters: TaskFilters, data = getAppData()) {
  return tasks.filter((task) => {
    if (filters.projectId && task.project_id !== filters.projectId) return false;
    if (filters.categoryId && task.category_id !== filters.categoryId) return false;
    if (filters.ownerId && task.owner_id !== filters.ownerId) return false;
    if (filters.participantId) {
      const participants = getTaskParticipants(data, task.id);
      const nodeAssignee = data.taskProcessNodes.some((node) => node.task_id === task.id && node.assignee_ids.includes(filters.participantId ?? ""));
      if (!participants.some((item) => item.user_id === filters.participantId) && !nodeAssignee) return false;
    }
    if (filters.currentNodeStatus && filters.currentNodeStatus !== "all") {
      const summary = getTaskFlowSummary(data, task);
      if (summary.currentNode?.status !== filters.currentNodeStatus) return false;
    }
    if (filters.blockedFlow && filters.blockedFlow !== "all") {
      const blocked = getTaskFlowSummary(data, task).blocked;
      if (filters.blockedFlow === "yes" && !blocked) return false;
      if (filters.blockedFlow === "no" && blocked) return false;
    }
    if (filters.status && filters.status !== "all" && task.status !== filters.status) return false;
    if (filters.priority && filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.overdue === "yes" && !isTaskOverdue(task)) return false;
    if (filters.overdue === "no" && isTaskOverdue(task)) return false;
    if (filters.keyTask === "yes" && !task.is_key_task) return false;
    if (filters.keyTask === "no" && task.is_key_task) return false;
    if (filters.keyword) {
      const keyword = filters.keyword.toLowerCase();
      const participantNames = getTaskParticipants(data, task.id)
        .map((participant) => data.profiles.find((profile) => profile.id === participant.user_id)?.name)
        .filter(Boolean)
        .join(" ");
      const nodeTitles = data.taskProcessNodes
        .filter((node) => node.task_id === task.id)
        .map((node) => node.title)
        .join(" ");
      const haystack = [task.task_code, task.title, task.description, task.progress_summary, task.deadline_text, participantNames, nodeTitles]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });
}

export function createTask(input: {
  project_id: string;
  category_id: string;
  title: string;
  description: string;
  owner_id: string;
  collaborator_ids: string[];
  responsible_ids?: string[];
  reviewer_ids?: string[];
  use_default_process?: boolean;
  priority: Priority;
  status: TaskStatus;
  deadline: string | null;
  deadline_text: string;
  is_key_task: boolean;
  need_leader_attention: boolean;
  risk_level: Task["risk_level"];
  progress_summary: string;
  created_by: string;
  subtask_ids?: string[];
  quick_subtasks?: QuickSubtaskInput[];
}) {
  const data = getAppData();
  const now = new Date().toISOString();
  const task: Task = {
    id: makeId("task"),
    task_code: `TASK-${todayKey().replaceAll("-", "").slice(0, 6)}-${String(data.tasks.length + 1).padStart(3, "0")}`,
    project_id: input.project_id,
    category_id: input.category_id,
    title: input.title,
    description: input.description,
    owner_id: input.owner_id,
    collaborator_ids: input.collaborator_ids,
    priority: input.priority,
    status: input.status,
    deadline: input.deadline,
    deadline_text: input.deadline_text,
    is_key_task: input.is_key_task,
    need_leader_attention: input.need_leader_attention,
    risk_level: input.risk_level,
    progress_summary: input.progress_summary,
    created_by: input.created_by,
    created_at: now,
    updated_at: now,
    completed_at: input.status === "completed" ? now : null,
  };
  data.tasks.unshift(task);
  replaceTaskParticipants(data, task, input.responsible_ids ?? [input.owner_id], input.collaborator_ids, input.reviewer_ids);
  createDefaultProcessForTask(data, task, input.responsible_ids ?? [input.owner_id]);
  const quickSubtaskIds = createQuickSubtasksForParent(data, task, input.quick_subtasks ?? [], input.created_by);
  replaceTaskRelations(data, task.id, [...(input.subtask_ids ?? []), ...quickSubtaskIds]);
  data.updates.unshift({
    id: makeId("upd"),
    task_id: task.id,
    update_content: input.progress_summary || "事项已创建。",
    update_type: "progress",
    new_status: input.status,
    created_by: input.created_by,
    created_at: now,
  });
  saveAppData(data);
  return task;
}

export function updateTask(
  taskId: string,
  patch: Partial<Task> & { responsible_ids?: string[]; reviewer_ids?: string[]; subtask_ids?: string[]; quick_subtasks?: QuickSubtaskInput[] },
) {
  const data = getAppData();
  const index = data.tasks.findIndex((task) => task.id === taskId);
  if (index === -1) return null;
  const { responsible_ids, reviewer_ids, subtask_ids, quick_subtasks, ...taskPatch } = patch;
  const next: Task = {
    ...data.tasks[index],
    ...taskPatch,
    updated_at: new Date().toISOString(),
  };
  if (next.status === "completed" && !next.completed_at) next.completed_at = new Date().toISOString();
  data.tasks[index] = next;
  if (responsible_ids || taskPatch.collaborator_ids || reviewer_ids) {
    replaceTaskParticipants(data, next, responsible_ids ?? [next.owner_id], taskPatch.collaborator_ids ?? next.collaborator_ids, reviewer_ids);
  }
  if (subtask_ids || quick_subtasks) {
    const quickSubtaskIds = createQuickSubtasksForParent(data, next, quick_subtasks ?? [], next.created_by);
    replaceTaskRelations(data, next.id, [...(subtask_ids ?? getChildTaskRelations(data, next.id).map((relation) => relation.child_task_id)), ...quickSubtaskIds]);
  }
  saveAppData(data);
  return next;
}

export function deleteTask(taskId: string) {
  const data = getAppData();
  data.tasks = data.tasks.filter((task) => task.id !== taskId);
  data.updates = data.updates.filter((update) => update.task_id !== taskId);
  data.taskParticipants = data.taskParticipants.filter((participant) => participant.task_id !== taskId);
  data.taskProcessNodes = data.taskProcessNodes.filter((node) => node.task_id !== taskId);
  data.taskProcessEdges = data.taskProcessEdges.filter((edge) => edge.task_id !== taskId);
  data.taskRelations = data.taskRelations.filter((relation) => relation.parent_task_id !== taskId && relation.child_task_id !== taskId);
  data.comments = data.comments.filter((comment) => comment.task_id !== taskId);
  data.attachments = data.attachments.filter((attachment) => attachment.task_id !== taskId);
  data.collaborationRequests = data.collaborationRequests.filter((request) => request.task_id !== taskId);
  saveAppData(data);
}

export function addTaskUpdate(input: {
  task_id: string;
  update_content: string;
  update_type: TaskUpdate["update_type"];
  new_status?: TaskStatus;
  process_node_id?: string | null;
  new_node_status?: ProcessNodeStatus;
  created_by: string;
}) {
  const data = getAppData();
  const task = data.tasks.find((item) => item.id === input.task_id);
  if (!task) return null;
  const now = new Date().toISOString();
  const oldTaskStatus = task.status;
  const nodeChange =
    input.process_node_id && input.new_node_status
      ? updateNodeStatus(data, task, input.process_node_id, input.new_node_status)
      : null;
  if (!input.process_node_id) {
    task.status = input.new_status ?? task.status;
    if (task.status === "completed") task.completed_at = now;
  }
  task.progress_summary = input.update_content;
  task.updated_at = now;
  const update: TaskUpdate = {
    id: makeId("upd"),
    task_id: input.task_id,
    process_node_id: input.process_node_id ?? null,
    update_content: input.update_content,
    update_type: input.update_type,
    old_status: oldTaskStatus,
    new_status: input.new_status ?? task.status,
    old_node_status: nodeChange?.oldStatus,
    new_node_status: nodeChange?.node.status,
    created_by: input.created_by,
    created_at: now,
  };
  data.updates.unshift(update);
  saveAppData(data);
  return update;
}

export function addComment(input: Omit<Comment, "id" | "created_at" | "liked_by_user_ids"> & { liked_by_user_ids?: string[] }) {
  const data = getAppData();
  const comment: Comment = {
    id: makeId("comment"),
    created_at: new Date().toISOString(),
    liked_by_user_ids: [],
    parent_comment_id: null,
    ...input,
  };
  data.comments.unshift(comment);
  saveAppData(data);
  return comment;
}

export function toggleCommentLike(commentId: string, userId: string) {
  const data = getAppData();
  const comment = data.comments.find((item) => item.id === commentId);
  if (!comment) return null;
  comment.liked_by_user_ids ??= [];
  comment.liked_by_user_ids = comment.liked_by_user_ids.includes(userId)
    ? comment.liked_by_user_ids.filter((id) => id !== userId)
    : [...comment.liked_by_user_ids, userId];
  saveAppData(data);
  return comment;
}

export function deleteComment(commentId: string) {
  const data = getAppData();
  const idsToDelete = collectCommentTreeIds(data.comments, commentId);
  data.comments = data.comments.filter((comment) => !idsToDelete.has(comment.id));
  saveAppData(data);
  return idsToDelete.size;
}

export function canDeleteComment(comment: Comment, profile: Profile) {
  return canSeeAllTasks(profile) || comment.created_by === profile.id;
}

export function addAttachment(input: Omit<Attachment, "id" | "uploaded_at">) {
  const data = getAppData();
  const attachment: Attachment = {
    id: makeId("attachment"),
    uploaded_at: new Date().toISOString(),
    ...input,
  };
  data.attachments.unshift(attachment);
  saveAppData(data);
  return attachment;
}

export function deleteAttachment(attachmentId: string) {
  const data = getAppData();
  const attachment = data.attachments.find((item) => item.id === attachmentId);
  data.attachments = data.attachments.filter((item) => item.id !== attachmentId);
  saveAppData(data);
  return attachment ?? null;
}

export function upsertProject(name: string) {
  const data = getAppData();
  const existing = data.projects.find((project) => project.project_name === name);
  if (existing) return existing;
  const now = new Date().toISOString();
  const project: Project = {
    id: makeId("project"),
    project_name: name,
    description: "",
    status: "active",
    created_at: now,
    updated_at: now,
  };
  data.projects.push(project);
  saveAppData(data);
  return project;
}

export function upsertCategory(name: string) {
  const data = getAppData();
  const existing = data.categories.find((category) => category.category_name === name);
  if (existing) return existing;
  const category: Category = {
    id: makeId("cat"),
    category_name: name,
    sort_order: data.categories.length + 1,
    description: "",
  };
  data.categories.push(category);
  saveAppData(data);
  return category;
}

export function upsertProfile(name: string) {
  const data = getAppData();
  const existing = data.profiles.find((profile) => profile.name === name);
  if (existing) return existing;
  const profile: Profile = {
    id: makeId("user"),
    name,
    email: `${name}@example.com`,
    role: "member",
    department: "工程管理部",
    position: "成员",
    status: "active",
  };
  data.profiles.push(profile);
  saveAppData(data);
  return profile;
}

export function importRows(rows: Array<Record<string, unknown>>) {
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const now = new Date().toISOString();
  const imported: Task[] = [];

  for (const row of rows) {
    const projectName = String(readCell(row, ["__sheet", "项目", "所属项目", "项目名称"]) || "未命名项目").trim();
    const categoryName = String(readCell(row, ["板块", "所属板块", "分类"]) || "其他").trim();
    const title = String(readCell(row, ["事项名称", "事项", "任务名称", "标题"])).trim();
    if (!title) continue;

    const ownerName = String(readCell(row, ["跟进人", "负责人", "责任人"]) || currentUser.name).trim();
    const description = String(readCell(row, ["进展/要求/备注", "进展要求备注", "备注", "事项说明", "说明"])).trim();
    const timeValue = readCell(row, ["时间要求", "截止时间", "完成时间", "deadline"]);
    const parsed = parseDeadlineText(timeValue);

    let project = data.projects.find((item) => item.project_name === projectName);
    if (!project) {
      project = {
        id: makeId("project"),
        project_name: projectName,
        description: "",
        status: "active",
        created_at: now,
        updated_at: now,
      };
      data.projects.push(project);
    }

    let category = data.categories.find((item) => item.category_name === categoryName);
    if (!category) {
      category = {
        id: makeId("cat"),
        category_name: categoryName,
        sort_order: data.categories.length + 1,
        description: "",
      };
      data.categories.push(category);
    }

    let owner = data.profiles.find((item) => item.name === ownerName);
    if (!owner) {
      owner = {
        id: makeId("user"),
        name: ownerName,
        email: `${ownerName}@example.com`,
        role: "member",
        department: "工程管理部",
        position: "成员",
        status: "active",
      };
      data.profiles.push(owner);
    }

    const task: Task = {
      id: makeId("task"),
      task_code: `TASK-${todayKey().replaceAll("-", "").slice(0, 6)}-${String(data.tasks.length + imported.length + 1).padStart(3, "0")}`,
      project_id: project.id,
      category_id: category.id,
      title,
      description,
      owner_id: owner.id,
      collaborator_ids: [],
      priority: parsed.priorityHint ?? "medium",
      status: "pending",
      deadline: parsed.deadline,
      deadline_text: parsed.deadline_text,
      is_key_task: false,
      need_leader_attention: false,
      risk_level: "none",
      progress_summary: description || "由 Excel 导入，待补充进展。",
      created_by: currentUser.id,
      created_at: now,
      updated_at: now,
      completed_at: null,
    };
    imported.push(task);
    replaceTaskParticipants(data, task, [owner.id], [], []);
    createDefaultProcessForTask(data, task, [owner.id]);
    data.updates.unshift({
      id: makeId("upd"),
      task_id: task.id,
      update_content: task.progress_summary,
      update_type: "import",
      new_status: "pending",
      created_by: currentUser.id,
      created_at: now,
    });
  }

  data.tasks = [...imported, ...data.tasks];
  saveAppData(data);
  return imported;
}
