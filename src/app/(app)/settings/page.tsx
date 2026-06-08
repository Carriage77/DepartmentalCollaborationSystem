import { AdminOnly } from "@/components/admin-only";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <AdminOnly>
      <PageHeader title="系统管理" description="维护 Supabase、附件桶和通知扩展配置入口。" />
      <Card>
        <CardHeader>
          <CardTitle>环境变量</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <div><code>NEXT_PUBLIC_SUPABASE_URL</code>：Supabase 项目地址</div>
          <div><code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>：浏览器匿名密钥</div>
          <div><code>SUPABASE_SERVICE_ROLE_KEY</code>：服务端管理密钥</div>
          <div><code>NEXT_PUBLIC_STORAGE_BUCKET</code>：附件存储桶，默认 task-attachments</div>
        </CardContent>
      </Card>
    </AdminOnly>
  );
}
