"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppData, getCurrentUser } from "@/lib/local-store";

export function AdminOnly({ children }: { children: React.ReactNode }) {
  const currentUser = getCurrentUser(getAppData());

  if (currentUser.role === "admin") return <>{children}</>;

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-amber-700" />
        <CardTitle>仅系统管理员可访问</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>当前账号没有管理项目、板块、成员或系统配置的权限。</p>
        <Link
          className="inline-flex h-9 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground shadow-sm hover:bg-muted"
          href="/dashboard"
        >
          返回首页
        </Link>
      </CardContent>
    </Card>
  );
}
