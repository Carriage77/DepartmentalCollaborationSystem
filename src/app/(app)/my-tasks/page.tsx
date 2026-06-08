"use client";

import Link from "next/link";
import { PageHeader } from "@/components/app-shell";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { myTaskBuckets } from "@/lib/analytics";
import { getAppData, getCurrentUser, visibleTasksForUser } from "@/lib/local-store";
import type { Task } from "@/lib/types";
import { formatDate, isTaskOverdue } from "@/lib/utils";

export default function MyTasksPage() {
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const visibleTasks = visibleTasksForUser(data.tasks, currentUser);
  const buckets = myTaskBuckets(visibleTasks, currentUser);

  return (
    <>
      <PageHeader title="我的任务" description="进入系统后第一时间看到自己负责、协办、到期和逾期事项。" />
      <div className="grid gap-4 sm:grid-cols-4">
        <Summary title="我负责" value={buckets.owned.length} />
        <Summary title="我协办" value={buckets.assisted.length} />
        <Summary title="今日到期" value={buckets.dueToday.length} />
        <Summary title="已逾期" value={buckets.overdue.length} danger />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <TaskList title="我负责的事项" tasks={buckets.owned} data={data} />
        <TaskList title="我协办的事项" tasks={buckets.assisted} data={data} />
        <TaskList title="今日到期" tasks={buckets.dueToday} data={data} />
        <TaskList title="等待别人反馈" tasks={buckets.waitingExternal} data={data} />
      </div>
    </>
  );
}

function Summary({ title, value, danger }: { title: string; value: number; danger?: boolean }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-sm text-muted-foreground">{title}</div>
        <div className={danger ? "mt-2 text-2xl font-semibold text-red-700" : "mt-2 text-2xl font-semibold"}>{value}</div>
      </CardContent>
    </Card>
  );
}

function TaskList({ title, tasks, data }: { title: string; tasks: Task[]; data: ReturnType<typeof getAppData> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {tasks.length === 0 ? <div className="text-sm text-muted-foreground">暂无事项</div> : null}
          {tasks.map((task) => {
            const project = data.projects.find((item) => item.id === task.project_id);
            return (
              <Link className="block rounded-md border border-border p-3 transition hover:bg-muted" href={`/tasks/${task.id}`} key={task.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{task.title}</span>
                  <StatusBadge status={task.status} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{project?.project_name}</span>
                  <span>{task.deadline ? formatDate(task.deadline) : task.deadline_text}</span>
                  {isTaskOverdue(task) ? <Badge tone="red">已逾期</Badge> : null}
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
