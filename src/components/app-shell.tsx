"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  FolderKanban,
  Home,
  LayoutList,
  LogOut,
  RotateCcw,
  Settings,
  Tags,
  UserCog,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getAppData, getCurrentUser, resetDemoData, setCurrentUserId } from "@/lib/local-store";
import { roleLabels } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/supabase";

const navItems = [
  { href: "/dashboard", label: "首页", icon: Home },
  { href: "/tasks", label: "事项列表", icon: LayoutList },
  { href: "/my-tasks", label: "我的任务", icon: ClipboardList },
  { href: "/reports", label: "统计报表", icon: BarChart3 },
  { href: "/profile", label: "个人资料", icon: UserCog },
  { href: "/projects", label: "项目管理", icon: FolderKanban, adminOnly: true },
  { href: "/categories", label: "板块管理", icon: Tags, adminOnly: true },
  { href: "/members", label: "成员管理", icon: Users, adminOnly: true },
  { href: "/settings", label: "系统管理", icon: Settings, adminOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [, setVersion] = useState(0);
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const isAdmin = currentUser.role === "admin";
  const displayName = currentUser.nickname?.trim() || currentUser.name;
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  useEffect(() => {
    function refreshUserData() {
      setVersion((value) => value + 1);
    }
    window.addEventListener("storage", refreshUserData);
    window.addEventListener("dcs-profile-updated", refreshUserData);
    return () => {
      window.removeEventListener("storage", refreshUserData);
      window.removeEventListener("dcs-profile-updated", refreshUserData);
    };
  }, []);

  function logout() {
    setCurrentUserId("user_leader");
    router.push("/login");
  }

  function resetData() {
    resetDemoData();
    setVersion((value) => value + 1);
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] border-r border-border bg-[#fbfcfd] lg:flex lg:flex-col">
        <div className="px-4 py-5">
          <Link href="/dashboard" className="block">
            <div className="text-base font-semibold leading-6">部门工作事项跟进系统</div>
            <div className="mt-1 text-xs text-muted-foreground">工作推进中枢</div>
          </Link>
          <div className="mt-4">
            <Badge tone={isSupabaseConfigured ? "green" : "yellow"}>
              {isSupabaseConfigured ? "Supabase已配置" : "演示数据模式"}
            </Badge>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {visibleNavItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                href={item.href}
                className={cn(
                  "group flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition",
                  "hover:bg-white hover:text-foreground hover:shadow-sm",
                  active && "bg-white text-primary shadow-sm ring-1 ring-border",
                )}
                key={item.href}
              >
                <span
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-md bg-muted text-muted-foreground transition",
                    active && "bg-primary text-primary-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="rounded-lg border border-border bg-white p-3">
            <Link className="flex items-center gap-3 rounded-md outline-none hover:bg-muted/70" href="/profile">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-secondary text-sm font-semibold text-secondary-foreground">
                {displayName.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{displayName}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {roleLabels[currentUser.role]} · {currentUser.position}
                </div>
              </div>
            </Link>
            <div className="mt-3 flex gap-2">
              {isAdmin ? (
                <Button className="flex-1" size="sm" variant="outline" onClick={resetData}>
                  <RotateCcw className="h-4 w-4" />
                  重置
                </Button>
              ) : (
                <Button className="flex-1" size="sm" variant="outline" onClick={() => router.push("/profile")}>
                  <UserCog className="h-4 w-4" />
                  资料
                </Button>
              )}
              <Button size="icon" variant="ghost" title="退出" onClick={logout}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur lg:hidden">
          <Link href="/dashboard" className="font-semibold">
            工作事项
          </Link>
          <Link href="/profile" className="text-sm text-muted-foreground">
            {displayName}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[22px] font-semibold leading-8 text-foreground">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}
