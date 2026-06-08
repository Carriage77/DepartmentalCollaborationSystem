# 部门工作事项跟进系统 MVP

根据需求文档实现的第一版可运行 MVP，技术栈为 Next.js、React、TypeScript、Tailwind CSS、Supabase 预留接入、SheetJS。

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:3000`，默认使用浏览器 `localStorage` 演示数据。进入 `/login` 可切换领导、成员、查看人员等身份。

## Supabase 接入

1. 在 Supabase SQL Editor 执行 `supabase/schema.sql`。
2. 复制 `.env.example` 为 `.env.local`，填写：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_STORAGE_BUCKET`
3. 创建或确认 `task-attachments` Storage bucket。

如果 `NEXT_PUBLIC_SUPABASE_URL` 误填成带 `/rest/v1/` 的 REST API 地址，系统会自动归一化为项目根地址。

## 附件上传

- 配置 `SUPABASE_SERVICE_ROLE_KEY` 后，附件会上传到私有 `task-attachments` bucket。
- 下载私有附件时，系统会生成 5 分钟有效的 signed URL。
- 未配置 Supabase 服务端密钥时，系统回退到浏览器本地演示存储，单个附件限制为 3MB。

## 已实现范围

- 登录身份切换与角色演示
- 首页驾驶舱统计
- 事项新增、编辑、删除、筛选、详情
- 进展更新与历史时间线
- 评论记录
- 附件上传、下载、删除
- 我的任务
- Excel 导入预览与确认导入
- 当前筛选结果导出 Excel
- 项目、板块、成员管理
- 统计报表
- Supabase 建表、RLS 脚本、Storage bucket 策略

## 安全说明

`xlsx` 用于兼容现有 Excel 台账导入导出。当前 npm audit 对该包报告原型污染和 ReDoS 风险，且上游暂无修复版本；生产使用时建议限制上传来源、文件大小和解析超时，或在第二阶段替换为维护状态更活跃的 Excel 解析库。
