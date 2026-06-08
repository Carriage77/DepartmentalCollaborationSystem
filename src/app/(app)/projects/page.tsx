import { AdminOnly } from "@/components/admin-only";
import { PageHeader } from "@/components/app-shell";
import { ProjectManager } from "@/components/simple-management";

export default function ProjectsPage() {
  return (
    <AdminOnly>
      <PageHeader title="项目管理" description="维护 Excel 工作表对应的项目或单位分类。" />
      <ProjectManager />
    </AdminOnly>
  );
}
