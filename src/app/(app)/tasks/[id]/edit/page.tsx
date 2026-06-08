"use client";

import { notFound, useParams } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { TaskForm } from "@/components/task-form";
import { getAppData } from "@/lib/local-store";

export default function EditTaskPage() {
  const params = useParams<{ id: string }>();
  const task = getAppData().tasks.find((item) => item.id === params.id);
  if (!task) notFound();
  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="编辑事项" description={task.task_code} />
      <TaskForm task={task} />
    </div>
  );
}
