"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  ListChecks,
  Plus,
  Target,
  TimerReset,
  TrendingUp,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/app-shell";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dashboardMetrics, categoryStats, leaderFocusTasks, memberLoad } from "@/lib/analytics";
import { getAppData, getCurrentUser, visibleTasksForUser } from "@/lib/local-store";
import { formatDate, isTaskOverdue } from "@/lib/utils";

export default function DashboardPage() {
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const tasks = visibleTasksForUser(data.tasks, currentUser);
  const metrics = dashboardMetrics(tasks);
  const focusTasks = leaderFocusTasks(tasks);
  const memberRows = memberLoad(data, tasks);
  const categoryRows = categoryStats(data, tasks).filter((item) => item.total > 0);

  const cards = [
    { label: "全部事项", value: metrics.total, icon: ListChecks, tone: "text-sky-700", bar: "bg-sky-600" },
    { label: "进行中", value: metrics.inProgress, icon: Clock, tone: "text-teal-700", bar: "bg-teal-600" },
    { label: "今日到期", value: metrics.dueToday, icon: Target, tone: "text-amber-700", bar: "bg-amber-500" },
    { label: "已逾期", value: metrics.overdue, icon: AlertTriangle, tone: "text-red-700", bar: "bg-red-600" },
    { label: "重点督办", value: metrics.keyTasks, icon: Flag, tone: "text-orange-700", bar: "bg-orange-500" },
    { label: "本周完成", value: metrics.completedThisWeek, icon: CheckCircle2, tone: "text-emerald-700", bar: "bg-emerald-600" },
  ];

  return (
    <>
      <PageHeader
        title="首页驾驶舱"
        description="截至今日的事项推进、风险和负荷。"
        action={
          <Link className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm" href="/tasks/new">
            <Plus className="h-4 w-4" />
            新建事项
          </Link>
        }
      />

      <section className="metric-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card className="overflow-hidden" key={card.label}>
              <div className={`h-1 ${card.bar}`} />
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="text-xs font-medium text-muted-foreground">{card.label}</div>
                  <div className="mt-2 text-2xl font-semibold leading-none">{card.value}</div>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-md bg-muted">
                  <Icon className={`h-5 w-5 ${card.tone}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_0.9fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>领导关注事项</CardTitle>
            <Badge tone={metrics.overdue > 0 ? "red" : "green"}>
              {metrics.overdue > 0 ? `${metrics.overdue}项逾期` : "无逾期"}
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="table-surface min-w-[780px] text-sm">
                <thead>
                  <tr>
                    <th className="text-left">事项</th>
                    <th className="text-left">负责人</th>
                    <th className="text-left">状态</th>
                    <th className="text-left">优先级</th>
                    <th className="text-left">时间要求</th>
                    <th className="text-left">预警</th>
                  </tr>
                </thead>
                <tbody>
                  {focusTasks.map((task) => {
                    const owner = data.profiles.find((profile) => profile.id === task.owner_id);
                    return (
                      <tr key={task.id}>
                        <td>
                          <Link className="font-semibold text-primary hover:underline" href={`/tasks/${task.id}`}>
                            {task.title}
                          </Link>
                          <div className="mt-1 max-w-[360px] truncate text-xs text-muted-foreground">{task.progress_summary}</div>
                        </td>
                        <td>{owner?.name}</td>
                        <td><StatusBadge status={task.status} /></td>
                        <td><PriorityBadge priority={task.priority} /></td>
                        <td>{task.deadline ? formatDate(task.deadline) : task.deadline_text}</td>
                        <td>{isTaskOverdue(task) ? <Badge tone="red">已逾期</Badge> : <span className="text-muted-foreground">{task.deadline_text}</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>板块推进情况</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryRows.map((item) => ({ name: item.category.category_name, 完成率: item.completionRate, 事项数: item.total }))}>
                <CartesianGrid stroke="hsl(213 24% 88%)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={12} tickLine={false} />
                <YAxis fontSize={12} tickLine={false} />
                <Tooltip cursor={{ fill: "hsl(190 42% 96%)" }} />
                <Bar dataKey="事项数" fill="#0e7490" radius={[4, 4, 0, 0]} />
                <Bar dataKey="完成率" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </section>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>人员任务负荷</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="table-surface min-w-[760px] text-sm">
              <thead>
                <tr>
                  <th className="text-left">成员</th>
                  <th className="text-left">当前负责</th>
                  <th className="text-left">逾期</th>
                  <th className="text-left">重点</th>
                  <th className="text-left">已完成</th>
                  <th className="text-left">负荷提示</th>
                </tr>
              </thead>
              <tbody>
                {memberRows.map((row) => (
                  <tr key={row.profile.id}>
                    <td className="font-semibold">{row.profile.name}</td>
                    <td>{row.total}</td>
                    <td className={row.overdue > 0 ? "font-semibold text-red-700" : ""}>{row.overdue}</td>
                    <td>{row.keyTasks}</td>
                    <td>{row.completed}</td>
                    <td>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <TimerReset className="h-4 w-4" />
                        {row.total >= 4 ? "任务偏多" : "负荷正常"}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
