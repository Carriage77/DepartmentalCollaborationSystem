import { AdminOnly } from "@/components/admin-only";
import { PageHeader } from "@/components/app-shell";
import { MemberManager } from "@/components/simple-management";

export default function MembersPage() {
  return (
    <AdminOnly>
      <PageHeader title="成员管理" description="维护部门成员、角色和演示身份。" />
      <MemberManager />
    </AdminOnly>
  );
}
