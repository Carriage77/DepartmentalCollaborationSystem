import { PageHeader } from "@/components/app-shell";
import { TaskForm } from "@/components/task-form";

export default function NewTaskPage() {
  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="新建事项" description="登记项目、板块、负责人、时间要求和初始进展。" />
      <TaskForm />
    </div>
  );
}
