import type { Priority, TaskStatus } from "@/lib/types";
import { priorityLabels, statusLabels } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";

const statusTone: Record<TaskStatus, "neutral" | "green" | "yellow" | "red" | "blue" | "teal"> = {
  pending: "neutral",
  in_progress: "blue",
  waiting_external: "teal",
  waiting_leader: "yellow",
  risk: "red",
  completed: "green",
  paused: "neutral",
  cancelled: "neutral",
};

const priorityTone: Record<Priority, "neutral" | "green" | "yellow" | "red" | "blue" | "teal"> = {
  low: "neutral",
  medium: "blue",
  high: "yellow",
  urgent: "red",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={statusTone[status]}>{statusLabels[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={priorityTone[priority]}>{priorityLabels[priority]}</Badge>;
}
