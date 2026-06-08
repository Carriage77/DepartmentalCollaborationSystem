"use client";

import { useState } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { getAppData, saveAppData } from "@/lib/local-store";
import { makeId } from "@/lib/utils";
import type { Category, Profile, Project, Role } from "@/lib/types";
import { roleLabels } from "@/lib/labels";

type ProjectForm = Pick<Project, "project_name" | "description" | "status">;
type CategoryForm = Pick<Category, "category_name" | "description" | "sort_order">;
type MemberForm = Pick<Profile, "name" | "email" | "role" | "department" | "position" | "status">;

const emptyProject: ProjectForm = { project_name: "", description: "", status: "active" };
const emptyCategory: CategoryForm = { category_name: "", description: "", sort_order: 1 };
const emptyMember: MemberForm = {
  name: "",
  email: "",
  role: "member",
  department: "工程管理部",
  position: "成员",
  status: "active",
};

export function ProjectManager() {
  const [, setVersion] = useState(0);
  const [form, setForm] = useState<ProjectForm>(emptyProject);
  const [editingId, setEditingId] = useState<string | null>(null);
  const data = getAppData();

  function save() {
    if (!form.project_name.trim()) return;
    const now = new Date().toISOString();
    if (editingId) {
      const index = data.projects.findIndex((item) => item.id === editingId);
      if (index >= 0) {
        data.projects[index] = { ...data.projects[index], ...form, updated_at: now };
      }
    } else {
      data.projects.push({
        id: makeId("project"),
        project_name: form.project_name.trim(),
        description: form.description?.trim() ?? "",
        status: form.status,
        created_at: now,
        updated_at: now,
      });
    }
    saveAppData(data);
    setForm(emptyProject);
    setEditingId(null);
    setVersion((value) => value + 1);
  }

  function edit(project: Project) {
    setEditingId(project.id);
    setForm({
      project_name: project.project_name,
      description: project.description ?? "",
      status: project.status,
    });
  }

  function remove(project: Project) {
    const used = data.tasks.some((task) => task.project_id === project.id);
    if (used) {
      window.alert("该项目已被事项使用，不能删除。可先调整相关事项的所属项目。");
      return;
    }
    if (!window.confirm(`确认删除项目“${project.project_name}”？`)) return;
    data.projects = data.projects.filter((item) => item.id !== project.id);
    saveAppData(data);
    setVersion((value) => value + 1);
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 grid gap-2 lg:grid-cols-[1fr_1.4fr_160px_auto]">
          <Input placeholder="项目名称" value={form.project_name} onChange={(event) => setForm((current) => ({ ...current, project_name: event.target.value }))} />
          <Input placeholder="说明" value={form.description ?? ""} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          <Select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as Project["status"] }))}>
            <option value="active">启用</option>
            <option value="paused">暂停</option>
            <option value="archived">归档</option>
          </Select>
          <FormActions editing={Boolean(editingId)} onCancel={() => { setEditingId(null); setForm(emptyProject); }} onSave={save} />
        </div>
        <DataTable headers={["项目名称", "状态", "说明", "事项数", "操作"]}>
          {data.projects.map((item) => (
            <tr key={item.id}>
              <td className="font-semibold">{item.project_name}</td>
              <td>{projectStatusText(item.status)}</td>
              <td className="text-muted-foreground">{item.description || "-"}</td>
              <td>{data.tasks.filter((task) => task.project_id === item.id).length}</td>
              <RowActions onDelete={() => remove(item)} onEdit={() => edit(item)} />
            </tr>
          ))}
        </DataTable>
      </CardContent>
    </Card>
  );
}

export function CategoryManager() {
  const [, setVersion] = useState(0);
  const data = getAppData();
  const [form, setForm] = useState<CategoryForm>({ ...emptyCategory, sort_order: data.categories.length + 1 });
  const [editingId, setEditingId] = useState<string | null>(null);

  function save() {
    if (!form.category_name.trim()) return;
    if (editingId) {
      const index = data.categories.findIndex((item) => item.id === editingId);
      if (index >= 0) data.categories[index] = { ...data.categories[index], ...form };
    } else {
      data.categories.push({
        id: makeId("cat"),
        category_name: form.category_name.trim(),
        sort_order: Number(form.sort_order) || data.categories.length + 1,
        description: form.description?.trim() ?? "",
      });
    }
    saveAppData(data);
    setForm({ ...emptyCategory, sort_order: data.categories.length + 1 });
    setEditingId(null);
    setVersion((value) => value + 1);
  }

  function edit(category: Category) {
    setEditingId(category.id);
    setForm({
      category_name: category.category_name,
      sort_order: category.sort_order,
      description: category.description ?? "",
    });
  }

  function remove(category: Category) {
    const used = data.tasks.some((task) => task.category_id === category.id);
    if (used) {
      window.alert("该板块已被事项使用，不能删除。可先调整相关事项的所属板块。");
      return;
    }
    if (!window.confirm(`确认删除板块“${category.category_name}”？`)) return;
    data.categories = data.categories.filter((item) => item.id !== category.id);
    saveAppData(data);
    setVersion((value) => value + 1);
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 grid gap-2 lg:grid-cols-[1fr_120px_1.4fr_auto]">
          <Input placeholder="板块名称" value={form.category_name} onChange={(event) => setForm((current) => ({ ...current, category_name: event.target.value }))} />
          <Input min={1} type="number" value={form.sort_order} onChange={(event) => setForm((current) => ({ ...current, sort_order: Number(event.target.value) }))} />
          <Input placeholder="说明" value={form.description ?? ""} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          <FormActions editing={Boolean(editingId)} onCancel={() => { setEditingId(null); setForm({ ...emptyCategory, sort_order: data.categories.length + 1 }); }} onSave={save} />
        </div>
        <DataTable headers={["排序", "板块名称", "说明", "事项数", "操作"]}>
          {[...data.categories].sort((a, b) => a.sort_order - b.sort_order).map((item) => (
            <tr key={item.id}>
              <td>{item.sort_order}</td>
              <td className="font-semibold">{item.category_name}</td>
              <td className="text-muted-foreground">{item.description || "-"}</td>
              <td>{data.tasks.filter((task) => task.category_id === item.id).length}</td>
              <RowActions onDelete={() => remove(item)} onEdit={() => edit(item)} />
            </tr>
          ))}
        </DataTable>
      </CardContent>
    </Card>
  );
}

export function MemberManager() {
  const [, setVersion] = useState(0);
  const [form, setForm] = useState<MemberForm>(emptyMember);
  const [editingId, setEditingId] = useState<string | null>(null);
  const data = getAppData();

  function save() {
    if (!form.name.trim()) return;
    const normalized: MemberForm = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim() || `${form.name.trim()}@example.com`,
      department: form.department.trim() || "工程管理部",
      position: form.position.trim() || "成员",
    };
    if (editingId) {
      const index = data.profiles.findIndex((item) => item.id === editingId);
      if (index >= 0) data.profiles[index] = { ...data.profiles[index], ...normalized };
    } else {
      data.profiles.push({
        id: makeId("user"),
        ...normalized,
      });
    }
    saveAppData(data);
    setForm(emptyMember);
    setEditingId(null);
    setVersion((value) => value + 1);
  }

  function edit(member: Profile) {
    setEditingId(member.id);
    setForm({
      name: member.name,
      email: member.email,
      role: member.role,
      department: member.department,
      position: member.position,
      status: member.status,
    });
  }

  function remove(member: Profile) {
    const used = data.tasks.some(
      (task) =>
        task.owner_id === member.id ||
        task.created_by === member.id ||
        task.collaborator_ids.includes(member.id),
    );
    if (used) {
      window.alert("该成员已关联事项，不能删除。可先调整负责人、协办人或创建人。");
      return;
    }
    if (!window.confirm(`确认删除成员“${member.name}”？`)) return;
    data.profiles = data.profiles.filter((item) => item.id !== member.id);
    saveAppData(data);
    setVersion((value) => value + 1);
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 grid gap-2 xl:grid-cols-[1fr_1.4fr_150px_1fr_1fr_140px_auto]">
          <Input placeholder="姓名" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          <Input placeholder="邮箱" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
          <Select value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as Role }))}>
            {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input placeholder="部门" value={form.department} onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))} />
          <Input placeholder="岗位" value={form.position} onChange={(event) => setForm((current) => ({ ...current, position: event.target.value }))} />
          <Select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as Profile["status"] }))}>
            <option value="active">启用</option>
            <option value="disabled">停用</option>
          </Select>
          <FormActions editing={Boolean(editingId)} onCancel={() => { setEditingId(null); setForm(emptyMember); }} onSave={save} />
        </div>
        <DataTable headers={["姓名", "角色", "部门", "岗位", "邮箱", "状态", "负责事项", "操作"]}>
          {data.profiles.map((item) => (
            <tr key={item.id}>
              <td className="font-semibold">{item.name}</td>
              <td>{roleLabels[item.role]}</td>
              <td>{item.department}</td>
              <td>{item.position}</td>
              <td className="text-muted-foreground">{item.email}</td>
              <td>{item.status === "active" ? "启用" : "停用"}</td>
              <td>{data.tasks.filter((task) => task.owner_id === item.id).length}</td>
              <RowActions onDelete={() => remove(item)} onEdit={() => edit(item)} />
            </tr>
          ))}
        </DataTable>
      </CardContent>
    </Card>
  );
}

function FormActions({
  editing,
  onCancel,
  onSave,
}: {
  editing: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Button className="shrink-0" onClick={onSave}>
        {editing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {editing ? "保存" : "新增"}
      </Button>
      {editing ? (
        <Button className="shrink-0" variant="outline" onClick={onCancel}>
          <X className="h-4 w-4" />
          取消
        </Button>
      ) : null}
    </div>
  );
}

function RowActions({ onDelete, onEdit }: { onDelete: () => void; onEdit: () => void }) {
  return (
    <td>
      <div className="flex gap-1">
        <Button size="icon" title="编辑" variant="ghost" onClick={onEdit}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button size="icon" title="删除" variant="ghost" onClick={onDelete}>
          <Trash2 className="h-4 w-4 text-red-700" />
        </Button>
      </div>
    </td>
  );
}

function DataTable({ children, headers }: { children: React.ReactNode; headers: string[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table-surface min-w-[760px] text-sm">
        <thead>
          <tr>{headers.map((header) => <th className="text-left" key={header}>{header}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function projectStatusText(status: Project["status"]) {
  if (status === "paused") return "暂停";
  if (status === "archived") return "归档";
  return "启用";
}
