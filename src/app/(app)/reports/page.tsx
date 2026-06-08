"use client";

import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryStats, dashboardMetrics, memberLoad } from "@/lib/analytics";
import { getAppData, getCurrentUser, visibleTasksForUser } from "@/lib/local-store";

export default function ReportsPage() {
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const tasks = visibleTasksForUser(data.tasks, currentUser);
  const metrics = dashboardMetrics(tasks);
  const categories = categoryStats(data, tasks);
  const members = memberLoad(data, tasks);

  return (
    <>
      <PageHeader title="统计报表" description="部门、成员和板块维度的 MVP 统计指标。" />
      <div className="grid gap-4 lg:grid-cols-3">
        <MetricCard title="部门层面" rows={[
          ["总事项数量", metrics.total],
          ["已完成事项数量", tasks.filter((task) => task.status === "completed").length],
          ["未完成事项数量", tasks.filter((task) => task.status !== "completed").length],
          ["逾期事项数量", metrics.overdue],
          ["重点事项数量", metrics.keyTasks],
          ["本周新增事项", metrics.addedThisWeek],
          ["本周完成事项", metrics.completedThisWeek],
        ]} />
        <MetricCard title="成员层面" rows={members.map((row) => [row.profile.name, `负责${row.total} / 逾期${row.overdue} / 完成${row.completed}`])} />
        <MetricCard title="板块层面" rows={categories.map((row) => [row.category.category_name, `${row.total}项 / 完成率${row.completionRate}% / 逾期${row.overdue}`])} />
      </div>
    </>
  );
}

function MetricCard({ title, rows }: { title: string; rows: Array<[string, string | number]> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {rows.map(([label, value]) => (
            <div className="flex items-center justify-between gap-3 border-b border-border pb-2 text-sm last:border-0" key={label}>
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium">{value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
