"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAppData, setCurrentUserId } from "@/lib/local-store";
import { roleLabels } from "@/lib/labels";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const data = getAppData();

  function enter(userId: string) {
    setCurrentUserId(userId);
    router.push("/dashboard");
  }

  return (
    <main className="grid min-h-screen bg-background p-4 lg:grid-cols-[420px_1fr]">
      <section className="flex flex-col justify-between rounded-lg border border-border bg-[#fbfcfd] p-6">
        <div>
          <div className="text-xl font-semibold">部门工作事项跟进系统</div>
          <div className="mt-2 text-sm text-muted-foreground">工作推进中枢</div>
          <div className="mt-5">
            <Badge tone={isSupabaseConfigured ? "green" : "yellow"}>
              {isSupabaseConfigured ? "Supabase已配置" : "演示数据模式"}
            </Badge>
          </div>
        </div>
        <div className="mt-8 grid gap-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            事项、进展、逾期和负荷集中管理
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            兼容 Excel 台账导入导出
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            预留 Supabase 权限和存储接入
          </div>
        </div>
      </section>

      <section className="grid place-items-center px-0 py-6 lg:px-8 lg:py-0">
        <Card className="w-full max-w-3xl overflow-hidden">
          <CardHeader className="bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">选择身份</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">本地演示使用，真实部署后接入 Supabase Auth。</p>
              </div>
              <Button onClick={() => enter("user_leader")}>
                刘总进入
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {data.profiles.map((profile) => (
                <button
                  className="flex items-center justify-between rounded-md border border-border bg-card p-3 text-left transition hover:border-primary hover:bg-secondary"
                  key={profile.id}
                  onClick={() => enter(profile.id)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted text-sm font-semibold">
                      {profile.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{profile.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{roleLabels[profile.role]} · {profile.position}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
