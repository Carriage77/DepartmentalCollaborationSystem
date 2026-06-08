"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Eye, FileUp, PencilLine, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { priorityLabels, statusLabels } from "@/lib/labels";
import { getParticipantProgress, getTaskFlowSummary, processNodeStatusLabel } from "@/lib/process-flow";
import {
  applyTaskFilters,
  canEditTask,
  deleteTask,
  getAppData,
  getCurrentUser,
  importRows,
  visibleTasksForUser,
} from "@/lib/local-store";
import type { Priority, ProcessNodeStatus, Task, TaskFilters, TaskStatus } from "@/lib/types";
import { daysBetween, formatDate, isTaskOverdue, parseDeadlineText } from "@/lib/utils";

type PreviewRow = Record<string, unknown> & { __sheet?: string };

export default function TasksPage() {
  const [, setVersion] = useState(0);
  const [filters, setFilters] = useState<TaskFilters>({
    status: "all",
    priority: "all",
    overdue: "all",
    keyTask: "all",
    currentNodeStatus: "all",
    blockedFlow: "all",
  });
  const [showImport, setShowImport] = useState(false);
  const [importPreview, setImportPreview] = useState<PreviewRow[]>([]);
  const [importMessage, setImportMessage] = useState("");
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const selectableProfiles = data.profiles.filter((profile) => profile.status === "active" && profile.role !== "admin");
  const visibleTasks = visibleTasksForUser(data.tasks, currentUser);
  const filtered = applyTaskFilters(visibleTasks, filters, data);

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const rows = filtered.map((task) => {
      const flow = getTaskFlowSummary(data, task);
      const participants = getParticipantProgress(data, task);
      return {
        事项编号: task.task_code,
        所属项目: data.projects.find((project) => project.id === task.project_id)?.project_name,
        所属板块: data.categories.find((category) => category.id === task.category_id)?.category_name,
        事项名称: task.title,
        牵头负责人: data.profiles.find((profile) => profile.id === task.owner_id)?.name,
        参与人进度: participants.map((row) => `${row.profile?.name ?? "未知"} ${row.percent}%`).join("；"),
        当前节点: flow.currentNode?.title ?? "",
        流程进度: `${flow.completed}/${flow.total}`,
        当前状态: statusLabels[task.status],
        优先级: priorityLabels[task.priority],
        时间要求: task.deadline ?? task.deadline_text,
        剩余天数: task.deadline ? daysBetween(task.deadline) : "",
        最近更新时间: task.updated_at.slice(0, 10),
        是否逾期: isTaskOverdue(task) ? "是" : "否",
        是否重点督办: task.is_key_task ? "是" : "否",
        最新进展: task.progress_summary,
      };
    });
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "事项台账");
    XLSX.writeFile(workbook, `事项台账-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function parseFile(file: File) {
    const XLSX = await import("xlsx");
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const parsedRows: PreviewRow[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      for (const row of json) parsedRows.push({ ...row, __sheet: sheetName });
    }
    setImportPreview(parsedRows);
    setImportMessage(`已解析 ${parsedRows.length} 行，确认后将写入事项列表。`);
  }

  function confirmImport() {
    const imported = importRows(importPreview);
    setImportPreview([]);
    setImportMessage(`已导入 ${imported.length} 个事项。`);
    setShowImport(false);
    setVersion((value) => value + 1);
  }

  function removeTask(taskId: string) {
    if (!window.confirm("确认删除该事项及其历史记录？")) return;
    deleteTask(taskId);
    setVersion((value) => value + 1);
  }

  return (
    <>
      <PageHeader
        title="事项列表"
        description={`${filtered.length} / ${visibleTasks.length} 项`}
        action={
          <>
            <Button variant="outline" onClick={() => setShowImport((value) => !value)}>
              {showImport ? <X className="h-4 w-4" /> : <FileUp className="h-4 w-4" />}
              {showImport ? "关闭导入" : "导入 Excel"}
            </Button>
            <Button variant="outline" onClick={exportExcel}>
              <Download className="h-4 w-4" />
              导出
            </Button>
            <Link className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm" href="/tasks/new">
              <Plus className="h-4 w-4" />
              新建
            </Link>
          </>
        }
      />

      {showImport ? (
        <Card className="mb-4">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Excel 导入</CardTitle>
            {importPreview.length > 0 ? (
              <Button onClick={confirmImport}>
                <Upload className="h-4 w-4" />
                确认导入
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-border bg-card p-5 text-center transition hover:bg-muted">
              <FileUp className="mb-3 h-8 w-8 text-primary" />
              <span className="font-medium">选择 Excel 文件</span>
              <span className="mt-1 text-sm text-muted-foreground">支持 .xlsx / .xls，兼容“板块、事项名称、跟进人、进展/要求/备注、时间要求”等字段。</span>
              <input
                accept=".xlsx,.xls"
                className="hidden"
                type="file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void parseFile(file);
                }}
              />
            </label>
            {importMessage ? <div className="mt-3 rounded-md bg-secondary p-3 text-sm text-secondary-foreground">{importMessage}</div> : null}
            {importPreview.length > 0 ? <ImportPreview rows={importPreview} /> : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="p-3">
          <div className="grid gap-2 md:grid-cols-4 xl:grid-cols-[2fr_repeat(9,1fr)]">
            <div className="relative md:col-span-2 xl:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="搜索事项、备注、编号、节点"
                value={filters.keyword ?? ""}
                onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
              />
            </div>
            <Select value={filters.projectId ?? ""} onChange={(event) => setFilters((current) => ({ ...current, projectId: event.target.value || undefined }))}>
              <option value="">全部项目</option>
              {data.projects.map((project) => <option key={project.id} value={project.id}>{project.project_name}</option>)}
            </Select>
            <Select value={filters.categoryId ?? ""} onChange={(event) => setFilters((current) => ({ ...current, categoryId: event.target.value || undefined }))}>
              <option value="">全部板块</option>
              {data.categories.map((category) => <option key={category.id} value={category.id}>{category.category_name}</option>)}
            </Select>
            <Select value={filters.ownerId ?? ""} onChange={(event) => setFilters((current) => ({ ...current, ownerId: event.target.value || undefined }))}>
              <option value="">全部牵头人</option>
              {selectableProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
            </Select>
            <Select value={filters.participantId ?? ""} onChange={(event) => setFilters((current) => ({ ...current, participantId: event.target.value || undefined }))}>
              <option value="">全部参与人</option>
              {selectableProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
            </Select>
            <Select value={filters.currentNodeStatus} onChange={(event) => setFilters((current) => ({ ...current, currentNodeStatus: event.target.value as ProcessNodeStatus | "all" }))}>
              <option value="all">全部节点状态</option>
              <option value="pending">待推进</option>
              <option value="active">进行中</option>
              <option value="blocked">卡住</option>
              <option value="completed">已完成</option>
              <option value="skipped">已跳过</option>
            </Select>
            <Select value={filters.blockedFlow} onChange={(event) => setFilters((current) => ({ ...current, blockedFlow: event.target.value as TaskFilters["blockedFlow"] }))}>
              <option value="all">流程不限</option>
              <option value="yes">流程卡住</option>
              <option value="no">流程正常</option>
            </Select>
            <Select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as TaskStatus | "all" }))}>
              <option value="all">全部事项状态</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <Select value={filters.priority} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value as Priority | "all" }))}>
              <option value="all">全部优先级</option>
              {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <Select value={filters.overdue} onChange={(event) => setFilters((current) => ({ ...current, overdue: event.target.value as TaskFilters["overdue"] }))}>
              <option value="all">逾期不限</option>
              <option value="yes">已逾期</option>
              <option value="no">未逾期</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="table-surface min-w-[1180px] text-sm">
              <thead>
                <tr>
                  <th className="w-[32%] text-left">事项</th>
                  <th className="text-left">项目/板块</th>
                  <th className="w-[18%] text-left">参与人</th>
                  <th className="text-left">状态</th>
                  <th className="w-[16%] text-left">流程</th>
                  <th className="text-left">时间</th>
                  <th className="text-left">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => (
                  <TaskRow
                    currentUser={currentUser}
                    data={data}
                    key={task.id}
                    onRemove={removeTask}
                    task={task}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function TaskRow({
  currentUser,
  data,
  onRemove,
  task,
}: {
  currentUser: ReturnType<typeof getCurrentUser>;
  data: ReturnType<typeof getAppData>;
  onRemove: (taskId: string) => void;
  task: Task;
}) {
  const project = data.projects.find((item) => item.id === task.project_id);
  const category = data.categories.find((item) => item.id === task.category_id);
  const owner = data.profiles.find((item) => item.id === task.owner_id);
  const remaining = task.deadline ? daysBetween(task.deadline) : null;
  const flow = getTaskFlowSummary(data, task);
  const participants = getParticipantProgress(data, task).filter((row) => row.profile?.role !== "admin");

  return (
    <tr>
      <td>
        <div className="flex flex-wrap items-center gap-2">
          <Link className="font-semibold text-primary hover:underline" href={`/tasks/${task.id}`}>{task.title}</Link>
          {task.is_key_task ? <Badge tone="yellow">重点</Badge> : null}
          {isTaskOverdue(task) ? <Badge tone="red">逾期</Badge> : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{task.task_code}</span>
          <span>{task.progress_summary}</span>
        </div>
      </td>
      <td>
        <div className="font-medium">{project?.project_name ?? "-"}</div>
        <div className="text-xs text-muted-foreground">{category?.category_name ?? "-"}</div>
      </td>
      <td>
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">牵头：<span className="font-medium text-foreground">{owner?.name ?? "-"}</span></div>
          <div className="flex flex-wrap gap-1">
            {participants.length === 0 ? <span className="text-xs text-muted-foreground">暂无参与人</span> : null}
            {participants.slice(0, 4).map((row) => (
              <Badge key={row.participant.id} tone={row.overdue > 0 ? "red" : row.percent === 100 ? "green" : "blue"}>
                {row.profile?.name ?? "未知"} {row.percent}%
              </Badge>
            ))}
            {participants.length > 4 ? <Badge tone="neutral">+{participants.length - 4}</Badge> : null}
          </div>
        </div>
      </td>
      <td>
        <div className="space-y-2">
          <StatusBadge status={task.status} />
          <div><PriorityBadge priority={task.priority} /></div>
        </div>
      </td>
      <td>
        <div className="flex items-center gap-2">
          <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${flow.percent}%` }} />
          </div>
          <span className="text-xs text-muted-foreground">{flow.completed}/{flow.total}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {flow.currentNode ? <Badge tone={flow.blocked ? "red" : "blue"}>{flow.currentNode.title}</Badge> : null}
          {flow.currentNode ? <span className="text-xs text-muted-foreground">{processNodeStatusLabel(flow.currentNode.status)}</span> : null}
        </div>
      </td>
      <td>
        <div>{task.deadline ? formatDate(task.deadline) : task.deadline_text}</div>
        <div className={remaining !== null && remaining < 0 ? "mt-1 text-xs font-semibold text-red-700" : "mt-1 text-xs text-muted-foreground"}>
          {remaining === null ? "无固定剩余天数" : `${remaining} 天`}
        </div>
      </td>
      <td>
        <div className="inline-flex rounded-md border border-border bg-card p-1 shadow-sm">
          <Link
            className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground"
            href={`/tasks/${task.id}`}
            title="查看事项"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {canEditTask(task, currentUser) ? (
            <>
              <Link
                className="inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground"
                href={`/tasks/${task.id}/edit`}
                title="编辑事项"
              >
                <PencilLine className="h-4 w-4" />
              </Link>
              <Button className="h-8 w-8" size="icon" variant="ghost" title="删除事项" onClick={() => onRemove(task.id)}>
                <Trash2 className="h-4 w-4 text-red-700" />
              </Button>
            </>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

function ImportPreview({ rows }: { rows: PreviewRow[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="table-surface min-w-[920px] text-sm">
        <thead>
          <tr>
            <th className="text-left">项目/工作表</th>
            <th className="text-left">板块</th>
            <th className="text-left">事项名称</th>
            <th className="text-left">跟进人</th>
            <th className="text-left">时间识别</th>
            <th className="text-left">进展/要求/备注</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 20).map((row, index) => {
            const parsed = parseDeadlineText(row["时间要求"] || row["截止时间"]);
            return (
              <tr key={`${row.__sheet}-${index}`}>
                <td>{String(row.__sheet ?? "")}</td>
                <td>{String(row["板块"] ?? "其他")}</td>
                <td className="font-semibold">{String(row["事项名称"] ?? row["事项"] ?? "")}</td>
                <td>{String(row["跟进人"] ?? row["负责人"] ?? "")}</td>
                <td>{parsed.deadline ?? parsed.deadline_text}</td>
                <td className="max-w-[320px] truncate">{String(row["进展/要求/备注"] ?? row["备注"] ?? "")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length > 20 ? <div className="mt-3 text-sm text-muted-foreground">仅展示前 20 行，共 {rows.length} 行。</div> : null}
    </div>
  );
}
