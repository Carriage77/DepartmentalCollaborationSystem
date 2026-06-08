"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleDot, Clock3, UserRoundCheck } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getChildTasks } from "@/lib/local-store";
import {
  getParticipantProgress,
  getTaskFlowSummary,
  isNodeOverdue,
  nodeStatusTone,
  participantRoleLabel,
  participantStatusLabel,
  processNodeStatusLabel,
} from "@/lib/process-flow";
import type { AppData, Task, TaskStatus } from "@/lib/types";
import { cn, formatDate, isTaskOverdue } from "@/lib/utils";

const completedStatuses: TaskStatus[] = ["completed", "cancelled"];

export function TaskProgressGraph({ data, task }: { data: AppData; task: Task }) {
  const childItems = getChildTasks(data, task.id);
  const activeChild = childItems.find(({ task: child }) => !completedStatuses.includes(child.status))?.task;
  const allChildrenDone = childItems.length > 0 && childItems.every(({ task: child }) => completedStatuses.includes(child.status));
  const currentTaskId = activeChild?.id ?? task.id;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>任务进展图</CardTitle>
        <Badge tone={allChildrenDone || task.status === "completed" ? "green" : activeChild ? "blue" : taskStatusTone(task)}>
          {childItems.length > 0 ? `${childItems.filter(({ task: child }) => completedStatuses.includes(child.status)).length}/${childItems.length} 子任务` : "单任务"}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-max items-stretch gap-2">
            <ProgressTaskBox
              data={data}
              task={task}
              titlePrefix="主任务"
              active={currentTaskId === task.id}
            />
            {childItems.map(({ task: child }, index) => (
              <div className="flex items-center gap-2" key={child.id}>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                <ProgressTaskBox
                  data={data}
                  task={child}
                  titlePrefix={`子任务 ${index + 1}`}
                  active={currentTaskId === child.id}
                  linked
                />
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ProgressTaskBox({
  active,
  data,
  linked,
  task,
  titlePrefix,
}: {
  active: boolean;
  data: AppData;
  linked?: boolean;
  task: Task;
  titlePrefix: string;
}) {
  const owner = data.profiles.find((profile) => profile.id === task.owner_id);
  const overdue = isTaskOverdue(task);
  const content = (
    <div
      className={cn(
        "w-56 rounded-md border p-3 transition",
        taskBoxTone(task, overdue),
        active && "border-primary shadow-sm ring-2 ring-primary/20",
        linked && "hover:-translate-y-0.5 hover:shadow-md",
      )}
      title={linked ? "查看任务" : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{titlePrefix}</span>
        {active ? <CircleDot className="h-4 w-4 text-primary" /> : completedStatuses.includes(task.status) ? <CheckCircle2 className="h-4 w-4 text-emerald-700" /> : <Clock3 className="h-4 w-4 text-muted-foreground" />}
      </div>
      <div className="mt-2 line-clamp-2 text-sm font-semibold">{task.title}</div>
      <div className="mt-2 flex flex-wrap gap-1">
        <StatusBadge status={task.status} />
        {overdue ? <Badge tone="red">逾期</Badge> : null}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">负责人：{owner?.name ?? "未指定"}</div>
    </div>
  );
  return linked ? <Link href={`/tasks/${task.id}`}>{content}</Link> : content;
}

function taskBoxTone(task: Task, overdue: boolean) {
  if (overdue || task.status === "risk") return "border-red-200 bg-red-50";
  if (task.status === "completed") return "border-emerald-200 bg-emerald-50";
  if (task.status === "waiting_leader") return "border-amber-200 bg-amber-50";
  if (task.status === "in_progress" || task.status === "waiting_external") return "border-sky-200 bg-sky-50";
  return "border-border bg-muted/50";
}

function taskStatusTone(task: Task): "neutral" | "green" | "yellow" | "red" | "blue" | "teal" {
  if (task.status === "completed") return "green";
  if (task.status === "risk") return "red";
  if (task.status === "waiting_leader") return "yellow";
  if (task.status === "waiting_external") return "teal";
  if (task.status === "in_progress") return "blue";
  return "neutral";
}

export function TaskFlowDiagram({ data, task }: { data: AppData; task: Task }) {
  const summary = getTaskFlowSummary(data, task);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle>任务流程图</CardTitle>
        <Badge tone={summary.blocked ? "red" : summary.percent === 100 ? "green" : "blue"}>
          {summary.completed}/{summary.total} 节点
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-max items-stretch gap-2">
            {summary.nodes.map((node, index) => {
              const overdue = isNodeOverdue(node);
              const assignees = node.assignee_ids
                .map((id) => data.profiles.find((profile) => profile.id === id)?.name)
                .filter(Boolean);
              return (
                <div className="flex items-center gap-2" key={node.id}>
                  <div
                    className={cn(
                      "w-44 rounded-md border p-3",
                      node.status === "completed" || node.status === "skipped"
                        ? "border-emerald-200 bg-emerald-50"
                        : overdue || node.status === "blocked"
                          ? "border-red-200 bg-red-50"
                          : node.status === "active"
                            ? "border-sky-200 bg-sky-50"
                            : "border-border bg-muted/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{node.title}</span>
                      {node.status === "completed" || node.status === "skipped" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      ) : node.status === "active" ? (
                        <CircleDot className="h-4 w-4 text-sky-700" />
                      ) : (
                        <Clock3 className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Badge tone={nodeStatusTone(node.status, overdue)}>{overdue ? "已逾期" : processNodeStatusLabel(node.status)}</Badge>
                    </div>
                    <div className="mt-2 truncate text-xs text-muted-foreground">{assignees.join("、") || "未指定人员"}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{node.due_date ? formatDate(node.due_date) : "无明确截止"}</div>
                  </div>
                  {index < summary.nodes.length - 1 ? <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function ParticipantProgressBoard({ data, task }: { data: AppData; task: Task }) {
  const rows = getParticipantProgress(data, task);

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2">
        <UserRoundCheck className="h-4 w-4 text-muted-foreground" />
        <CardTitle>人员进度看板</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3">
          {rows.map((row) => (
            <div className="rounded-md border border-border p-3" key={row.participant.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{row.profile?.name ?? "未知人员"}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {participantRoleLabel(row.participant.role)} · {row.currentNode?.title ?? "暂无待办节点"}
                  </div>
                </div>
                <Badge tone={row.overdue > 0 || row.participant.status === "blocked" ? "red" : row.percent === 100 ? "green" : "blue"}>
                  {participantStatusLabel(row.participant.status)}
                </Badge>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${row.percent}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                <span>完成率 {row.percent}%</span>
                <span>节点 {row.completed}/{row.assignedNodes.length}</span>
                <span>逾期 {row.overdue}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
