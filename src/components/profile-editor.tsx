"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Save, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { getAppData, getCurrentUser, saveAppData } from "@/lib/local-store";
import { roleLabels } from "@/lib/labels";

type ProfileForm = {
  real_name: string;
  nickname: string;
  email: string;
  phone: string;
  department: string;
  position: string;
};

export function ProfileEditor() {
  const [, setVersion] = useState(0);
  const [saved, setSaved] = useState(false);
  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const initialForm = useMemo<ProfileForm>(
    () => ({
      real_name: currentUser.real_name ?? currentUser.name,
      nickname: currentUser.nickname ?? currentUser.name,
      email: currentUser.email,
      phone: currentUser.phone ?? "",
      department: currentUser.department,
      position: currentUser.position,
    }),
    [currentUser],
  );
  const [form, setForm] = useState<ProfileForm>(initialForm);

  function updateField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  }

  function saveProfile() {
    const index = data.profiles.findIndex((profile) => profile.id === currentUser.id);
    if (index < 0) return;
    const realName = form.real_name.trim() || currentUser.name;
    const nickname = form.nickname.trim() || realName;
    data.profiles[index] = {
      ...data.profiles[index],
      name: nickname,
      real_name: realName,
      nickname,
      email: form.email.trim(),
      phone: form.phone.trim(),
      department: form.department.trim() || currentUser.department,
      position: form.position.trim() || currentUser.position,
    };
    saveAppData(data);
    window.dispatchEvent(new Event("dcs-profile-updated"));
    setSaved(true);
    setVersion((value) => value + 1);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader className="flex-row items-center gap-2">
          <UserRound className="h-4 w-4 text-muted-foreground" />
          <CardTitle>基础资料</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="真实姓名">
            <Input value={form.real_name} onChange={(event) => updateField("real_name", event.target.value)} />
          </Field>
          <Field label="昵称">
            <Input value={form.nickname} onChange={(event) => updateField("nickname", event.target.value)} />
          </Field>
          <Field label="邮箱">
            <Input type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} />
          </Field>
          <Field label="手机号">
            <Input type="tel" value={form.phone} onChange={(event) => updateField("phone", event.target.value)} />
          </Field>
          <Field label="部门">
            <Input value={form.department} onChange={(event) => updateField("department", event.target.value)} />
          </Field>
          <Field label="岗位">
            <Input value={form.position} onChange={(event) => updateField("position", event.target.value)} />
          </Field>
          <div className="flex items-center gap-3 md:col-span-2">
            <Button onClick={saveProfile}>
              <Save className="h-4 w-4" />
              保存资料
            </Button>
            {saved ? (
              <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                已保存
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>账号信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">账号角色</span>
            <span className="font-medium">{roleLabels[currentUser.role]}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">账号状态</span>
            <span className="font-medium">{currentUser.status === "active" ? "启用" : "停用"}</span>
          </div>
          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
            角色、账号状态由系统管理员维护。个人资料保存后，侧边栏和任务协同中的姓名会优先使用昵称展示。
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
