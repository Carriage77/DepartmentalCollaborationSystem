import { AdminOnly } from "@/components/admin-only";
import { PageHeader } from "@/components/app-shell";
import { CategoryManager } from "@/components/simple-management";

export default function CategoriesPage() {
  return (
    <AdminOnly>
      <PageHeader title="板块管理" description="维护商务、设计、水工、现场、内业等工作板块。" />
      <CategoryManager />
    </AdminOnly>
  );
}
