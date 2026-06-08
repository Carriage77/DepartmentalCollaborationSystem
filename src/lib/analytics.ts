import type { AppData, Profile, Task } from "@/lib/types";
import { isDueSoon, isDueToday, isLongUnupdated, isTaskOverdue, todayKey } from "@/lib/utils";

export function dashboardMetrics(tasks: Task[]) {
  const today = todayKey();
  const weekStart = new Date(`${today}T00:00:00`);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
  return {
    total: tasks.length,
    inProgress: tasks.filter((task) => ["pending", "in_progress", "waiting_external", "waiting_leader", "risk"].includes(task.status)).length,
    dueToday: tasks.filter((task) => isDueToday(task)).length,
    dueSoon: tasks.filter((task) => isDueSoon(task)).length,
    overdue: tasks.filter((task) => isTaskOverdue(task)).length,
    keyTasks: tasks.filter((task) => task.is_key_task).length,
    riskTasks: tasks.filter((task) => task.status === "risk" || task.risk_level === "high").length,
    completedThisWeek: tasks.filter(
      (task) => task.completed_at && new Date(task.completed_at).getTime() >= weekStart.getTime(),
    ).length,
    addedThisWeek: tasks.filter((task) => new Date(task.created_at).getTime() >= weekStart.getTime()).length,
  };
}

export function leaderFocusTasks(tasks: Task[]) {
  return tasks
    .filter(
      (task) =>
        isTaskOverdue(task) ||
        task.priority === "urgent" ||
        task.status === "waiting_leader" ||
        task.status === "risk" ||
        isLongUnupdated(task),
    )
    .slice(0, 8);
}

export function memberLoad(data: AppData, tasks: Task[]) {
  return data.profiles
    .filter((profile) => profile.role !== "admin" && profile.role !== "viewer")
    .map((profile) => {
      const owned = tasks.filter((task) => task.owner_id === profile.id);
      return {
        profile,
        total: owned.length,
        overdue: owned.filter((task) => isTaskOverdue(task)).length,
        keyTasks: owned.filter((task) => task.is_key_task).length,
        completed: owned.filter((task) => task.status === "completed").length,
      };
    });
}

export function categoryStats(data: AppData, tasks: Task[]) {
  return data.categories.map((category) => {
    const scoped = tasks.filter((task) => task.category_id === category.id);
    const completed = scoped.filter((task) => task.status === "completed").length;
    return {
      category,
      total: scoped.length,
      overdue: scoped.filter((task) => isTaskOverdue(task)).length,
      completed,
      completionRate: scoped.length ? Math.round((completed / scoped.length) * 100) : 0,
    };
  });
}

export function myTaskBuckets(tasks: Task[], profile: Profile) {
  const owned = tasks.filter((task) => task.owner_id === profile.id);
  const assisted = tasks.filter(
    (task) => task.owner_id !== profile.id && (task.collaborator_ids.includes(profile.id) || canSeeOnlyOwned(profile)),
  );
  return {
    owned,
    assisted,
    dueToday: tasks.filter((task) => task.owner_id === profile.id && isDueToday(task)),
    overdue: tasks.filter((task) => task.owner_id === profile.id && isTaskOverdue(task)),
    waitingExternal: tasks.filter((task) => task.owner_id === profile.id && task.status === "waiting_external"),
  };
}

function canSeeOnlyOwned(profile: Profile) {
  return profile.role === "member" || profile.role === "viewer";
}
