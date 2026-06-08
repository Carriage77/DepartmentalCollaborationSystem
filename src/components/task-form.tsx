"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MultiSelectDropdown } from "@/components/ui/multi-select-dropdown";
import { StatusBadge } from "@/components/status-badge";
import { priorityLabels, statusLabels } from "@/lib/labels";
import { getTaskParticipants } from "@/lib/process-flow";
import {
  createTask,
  getChildTaskRelations,
  getAppData,
  getCurrentUser,
  updateTask,
  wouldCreateTaskCycle,
  type QuickSubtaskInput,
} from "@/lib/local-store";
import type { Priority, RiskLevel, Task, TaskStatus } from "@/lib/types";

type QuickSubtaskDraft = QuickSubtaskInput & { temp_id: string };

export function TaskForm({ task }: { task?: Task }) {
  const router = useRouter();
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const assignableProfiles = useMemo(
    () => data.profiles.filter((profile) => profile.status === "active" && profile.role !== "admin"),
    [data.profiles],
  );
  const defaultOwnerId = task?.owner_id ?? (currentUser.role === "admin" ? assignableProfiles[0]?.id : currentUser.id) ?? assignableProfiles[0]?.id ?? "";
  const existingParticipants = task ? getTaskParticipants(data, task.id) : [];
  const existingSubtaskIds = task ? getChildTaskRelations(data, task.id).map((relation) => relation.child_task_id) : [];
  const existingResponsibleIds = existingParticipants
    .filter((participant) => participant.role === "lead" || participant.role === "responsible")
    .map((participant) => participant.user_id)
    .filter((id) => assignableProfiles.some((profile) => profile.id === id));
  const existingReviewerIds = existingParticipants
    .filter((participant) => participant.role === "reviewer")
    .map((participant) => participant.user_id)
    .filter((id) => assignableProfiles.some((profile) => profile.id === id));

  const [form, setForm] = useState({
    project_id: task?.project_id ?? data.projects[0]?.id ?? "",
    category_id: task?.category_id ?? data.categories[0]?.id ?? "",
    title: task?.title ?? "",
    description: task?.description ?? "",
    owner_id: defaultOwnerId,
    responsible_ids: existingResponsibleIds.length ? existingResponsibleIds : [defaultOwnerId].filter(Boolean),
    collaborator_ids: (task?.collaborator_ids ?? []).filter((id) => assignableProfiles.some((profile) => profile.id === id)),
    reviewer_ids: existingReviewerIds,
    priority: task?.priority ?? ("medium" as Priority),
    status: task?.status ?? ("pending" as TaskStatus),
    deadline: task?.deadline ?? "",
    deadline_text: task?.deadline_text ?? "",
    is_key_task: task?.is_key_task ?? false,
    need_leader_attention: task?.need_leader_attention ?? false,
    risk_level: task?.risk_level ?? ("none" as RiskLevel),
    progress_summary: task?.progress_summary ?? "",
    use_default_process: !task,
    subtask_ids: existingSubtaskIds,
  });
  const [quickSubtasks, setQuickSubtasks] = useState<QuickSubtaskDraft[]>([]);
  const [quickDraft, setQuickDraft] = useState<QuickSubtaskInput>({
    title: "",
    owner_id: defaultOwnerId,
    deadline: "",
  });

  const profileOptions = useMemo(
    () =>
      assignableProfiles.map((profile) => ({
        value: profile.id,
        label: profile.name,
        helper: `${profile.department || "未设置部门"} · ${profile.position || "未设置岗位"}`,
      })),
    [assignableProfiles],
  );
  const subtaskOptions = useMemo(
    () =>
      data.tasks
        .filter((candidate) => candidate.id !== task?.id)
        .filter((candidate) => !task || !wouldCreateTaskCycle(data, task.id, candidate.id) || form.subtask_ids.includes(candidate.id))
        .map((candidate) => {
          const owner = data.profiles.find((profile) => profile.id === candidate.owner_id);
          return {
            value: candidate.id,
            label: candidate.title,
            helper: `${owner?.name ?? "未指定"} · ${statusLabels[candidate.status]}`,
          };
        }),
    [data, form.subtask_ids, task],
  );

  function setValue<T extends keyof typeof form>(key: T, value: (typeof form)[T]) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "owner_id" && typeof value === "string" && !next.responsible_ids.includes(value)) {
        next.responsible_ids = [value, ...next.responsible_ids];
      }
      return next;
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      responsible_ids: Array.from(new Set([form.owner_id, ...form.responsible_ids].filter(Boolean))),
      deadline: form.deadline || null,
      deadline_text: form.deadline_text || form.deadline || "待确认",
      created_by: currentUser.id,
      subtask_ids: form.subtask_ids,
      quick_subtasks: quickSubtasks.map((quick) => ({
        title: quick.title,
        owner_id: quick.owner_id,
        deadline: quick.deadline,
      })),
    };
    const saved = task ? updateTask(task.id, payload) : createTask(payload);
    if (saved) router.push(`/tasks/${saved.id}`);
  }

  function addQuickSubtask() {
    if (!quickDraft.title.trim() || !quickDraft.owner_id) return;
    setQuickSubtasks((current) => [
      ...current,
      {
        ...quickDraft,
        title: quickDraft.title.trim(),
        temp_id: `quick_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    ]);
    setQuickDraft({ title: "", owner_id: defaultOwnerId, deadline: "" });
  }

  function removeExistingSubtask(taskId: string) {
    setValue("subtask_ids", form.subtask_ids.filter((id) => id !== taskId));
  }

  function moveExistingSubtask(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= form.subtask_ids.length) return;
    const next = [...form.subtask_ids];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setValue("subtask_ids", next);
  }

  function moveQuickSubtask(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= quickSubtasks.length) return;
    setQuickSubtasks((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  return (
    <form className="mx-auto max-w-[1180px] space-y-6 pb-10" onSubmit={submit}>
      <Card className="overflow-visible">
        <CardHeader className="px-6 py-4 sm:px-7">
          <CardTitle className="text-base">事项信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-5 px-6 pb-6 pt-5 sm:px-7 lg:grid-cols-2">
          <Field label="所属项目">
            <Select value={form.project_id} onChange={(event) => setValue("project_id", event.target.value)}>
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>{project.project_name}</option>
              ))}
            </Select>
          </Field>
          <Field label="所属板块">
            <Select value={form.category_id} onChange={(event) => setValue("category_id", event.target.value)}>
              {data.categories.map((category) => (
                <option key={category.id} value={category.id}>{category.category_name}</option>
              ))}
            </Select>
          </Field>
          <Field label="事项名称">
            <Input required value={form.title} onChange={(event) => setValue("title", event.target.value)} />
          </Field>
          <Field label="牵头负责人">
            <Select value={form.owner_id} onChange={(event) => setValue("owner_id", event.target.value)}>
              {assignableProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>{profile.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="事项说明">
            <Textarea value={form.description} onChange={(event) => setValue("description", event.target.value)} />
          </Field>
          <Field label="最新进展">
            <Textarea value={form.progress_summary} onChange={(event) => setValue("progress_summary", event.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <Card className="overflow-visible">
        <CardHeader className="px-6 py-4 sm:px-7">
          <CardTitle className="text-base">人员安排</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-5 px-6 pb-6 pt-5 sm:px-7 lg:grid-cols-3">
          <Field label="责任人">
            <MultiSelectDropdown
              options={profileOptions}
              placeholder="选择一个或多个责任人"
              value={form.responsible_ids}
              onChange={(value) => setValue("responsible_ids", value)}
            />
          </Field>
          <Field label="协办人">
            <MultiSelectDropdown
              options={profileOptions}
              placeholder="选择协办人员"
              value={form.collaborator_ids}
              onChange={(value) => setValue("collaborator_ids", value)}
            />
          </Field>
          <Field label="审核人">
            <MultiSelectDropdown
              options={profileOptions}
              placeholder="选择审核人员"
              value={form.reviewer_ids}
              onChange={(value) => setValue("reviewer_ids", value)}
            />
          </Field>
        </CardContent>
      </Card>

      <Card className="overflow-visible">
        <CardHeader className="px-6 py-4 sm:px-7">
          <CardTitle className="text-base">子任务安排</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 px-6 pb-6 pt-5 sm:px-7">
          <Field label="关联已有事项">
            <MultiSelectDropdown
              emptyText="暂无可关联事项"
              options={subtaskOptions}
              placeholder="选择已有事项作为子任务"
              value={form.subtask_ids}
              onChange={(value) => setValue("subtask_ids", value)}
            />
          </Field>

          {(form.subtask_ids.length > 0 || quickSubtasks.length > 0) ? (
            <div className="grid gap-2">
              {form.subtask_ids.map((subtaskId, index) => {
                const subtask = data.tasks.find((item) => item.id === subtaskId);
                const owner = subtask ? data.profiles.find((profile) => profile.id === subtask.owner_id) : null;
                if (!subtask) return null;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3" key={subtaskId}>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{index + 1}. {subtask.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{owner?.name ?? "未指定负责人"}</span>
                        <StatusBadge status={subtask.status} />
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button disabled={index === 0} size="icon" type="button" variant="ghost" title="上移" onClick={() => moveExistingSubtask(index, -1)}>
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button disabled={index === form.subtask_ids.length - 1} size="icon" type="button" variant="ghost" title="下移" onClick={() => moveExistingSubtask(index, 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button size="icon" type="button" variant="ghost" title="移除" onClick={() => removeExistingSubtask(subtaskId)}>
                        <Trash2 className="h-4 w-4 text-red-700" />
                      </Button>
                    </div>
                  </div>
                );
              })}
              {quickSubtasks.map((subtask, index) => {
                const owner = data.profiles.find((profile) => profile.id === subtask.owner_id);
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border bg-muted/40 p-3" key={subtask.temp_id}>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">新建：{subtask.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {owner?.name ?? "未指定负责人"} · {subtask.deadline || "待确认时间"}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button disabled={index === 0} size="icon" type="button" variant="ghost" title="上移" onClick={() => moveQuickSubtask(index, -1)}>
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button disabled={index === quickSubtasks.length - 1} size="icon" type="button" variant="ghost" title="下移" onClick={() => moveQuickSubtask(index, 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button size="icon" type="button" variant="ghost" title="移除" onClick={() => setQuickSubtasks((current) => current.filter((item) => item.temp_id !== subtask.temp_id))}>
                        <Trash2 className="h-4 w-4 text-red-700" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="grid gap-3 rounded-md border border-border bg-muted/30 p-3 lg:grid-cols-[1fr_180px_180px_auto]">
            <Input
              placeholder="快捷新建子任务名称"
              value={quickDraft.title}
              onChange={(event) => setQuickDraft((current) => ({ ...current, title: event.target.value }))}
            />
            <Select
              value={quickDraft.owner_id}
              onChange={(event) => setQuickDraft((current) => ({ ...current, owner_id: event.target.value }))}
            >
              {assignableProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>{profile.name}</option>
              ))}
            </Select>
            <Input
              type="date"
              value={quickDraft.deadline ?? ""}
              onChange={(event) => setQuickDraft((current) => ({ ...current, deadline: event.target.value }))}
            />
            <Button type="button" variant="outline" onClick={addQuickSubtask}>
              <Plus className="h-4 w-4" />
              添加
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-visible">
        <CardHeader className="px-6 py-4 sm:px-7">
          <CardTitle className="text-base">状态与要求</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-5 px-6 pb-6 pt-5 sm:px-7 lg:grid-cols-2">
          <Field label="优先级">
            <Select value={form.priority} onChange={(event) => setValue("priority", event.target.value as Priority)}>
              {Object.entries(priorityLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
          <Field label="当前状态">
            <Select value={form.status} onChange={(event) => setValue("status", event.target.value as TaskStatus)}>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
          <Field label="截止日期">
            <Input type="date" value={form.deadline} onChange={(event) => setValue("deadline", event.target.value)} />
          </Field>
          <Field label="时间要求文本">
            <Input value={form.deadline_text} placeholder="如：持续跟进、ASAP、待确认" onChange={(event) => setValue("deadline_text", event.target.value)} />
          </Field>
          <Field label="风险等级">
            <Select value={form.risk_level} onChange={(event) => setValue("risk_level", event.target.value as RiskLevel)}>
              <option value="none">无</option>
              <option value="low">低</option>
              <option value="medium">中</option>
              <option value="high">高</option>
            </Select>
          </Field>
          <div className="grid content-end gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <input checked={form.is_key_task} type="checkbox" onChange={(event) => setValue("is_key_task", event.target.checked)} />
              重点督办
            </label>
            <label className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <input checked={form.need_leader_attention} type="checkbox" onChange={(event) => setValue("need_leader_attention", event.target.checked)} />
              需要领导关注
            </label>
            {!task ? (
              <label className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm sm:col-span-2">
                <input checked={form.use_default_process} type="checkbox" onChange={(event) => setValue("use_default_process", event.target.checked)} />
                生成默认流程：资料准备、内部处理、领导确认、外部反馈、完成归档
              </label>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit">
          <Save className="h-4 w-4" />
          保存事项
        </Button>
      </div>
    </form>
  );
}
