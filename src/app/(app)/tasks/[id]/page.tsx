"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  FileText,
  MessageSquarePlus,
  Paperclip,
  PencilLine,
  Reply,
  Save,
  ThumbsUp,
  Trash2,
  Upload,
} from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { PriorityBadge, StatusBadge } from "@/components/status-badge";
import { ParticipantProgressBoard, TaskProgressGraph } from "@/components/task-flow-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/field";
import { formatFileSize, openAttachment, removeTaskAttachment, uploadTaskAttachment } from "@/lib/attachment-service";
import { statusLabels } from "@/lib/labels";
import { getTaskNodes, getTaskParticipants, participantRoleLabel, processNodeStatusLabel } from "@/lib/process-flow";
import {
  addComment,
  addTaskUpdate,
  canDeleteComment,
  canEditTask,
  deleteComment,
  getAppData,
  getCurrentUser,
  toggleCommentLike,
} from "@/lib/local-store";
import type { Attachment, Comment, ProcessNodeStatus, Profile, Task, TaskStatus } from "@/lib/types";
import { formatDate, isTaskOverdue } from "@/lib/utils";

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const data = getAppData();
  const task = data.tasks.find((item) => item.id === params.id);
  if (!task) {
    return (
      <>
        <PageHeader title="事项不存在" description="该事项可能已被删除，或当前身份无权查看。" />
        <Link className="text-primary hover:underline" href="/tasks">返回事项列表</Link>
      </>
    );
  }
  return <TaskDetailContent initialTask={task} />;
}

function TaskDetailContent({ initialTask }: { initialTask: Task }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setVersion] = useState(0);
  const [updateText, setUpdateText] = useState("");
  const [updateTarget, setUpdateTarget] = useState("overall");
  const [nextStatus, setNextStatus] = useState<TaskStatus>(initialTask.status);
  const [nextNodeStatus, setNextNodeStatus] = useState<ProcessNodeStatus>("completed");
  const [commentText, setCommentText] = useState("");
  const [replyingCommentId, setReplyingCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const data = getAppData();
  const currentUser = getCurrentUser(data);
  const currentTask = data.tasks.find((item) => item.id === initialTask.id) ?? initialTask;
  const project = data.projects.find((item) => item.id === currentTask.project_id);
  const category = data.categories.find((item) => item.id === currentTask.category_id);
  const owner = data.profiles.find((item) => item.id === currentTask.owner_id);
  const participants = getTaskParticipants(data, currentTask.id);
  const nodes = getTaskNodes(data, currentTask.id);
  const updates = data.updates
    .filter((update) => update.task_id === currentTask.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const comments = data.comments
    .filter((comment) => comment.task_id === currentTask.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const rootComments = comments.filter((comment) => !comment.parent_comment_id);
  const repliesByComment = comments.reduce<Record<string, Comment[]>>((acc, comment) => {
    if (!comment.parent_comment_id) return acc;
    acc[comment.parent_comment_id] ??= [];
    acc[comment.parent_comment_id].push(comment);
    return acc;
  }, {});
  const attachments = data.attachments
    .filter((attachment) => attachment.task_id === currentTask.id)
    .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));

  function submitUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!updateText.trim()) return;
    const isNodeUpdate = updateTarget !== "overall";
    addTaskUpdate({
      task_id: currentTask.id,
      process_node_id: isNodeUpdate ? updateTarget : null,
      update_content: updateText,
      update_type: isNodeUpdate
        ? nextNodeStatus === "completed"
          ? "completion"
          : "status_change"
        : nextStatus === "completed"
          ? "completion"
          : nextStatus !== currentTask.status
            ? "status_change"
            : "progress",
      new_status: isNodeUpdate ? undefined : nextStatus,
      new_node_status: isNodeUpdate ? nextNodeStatus : undefined,
      created_by: currentUser.id,
    });
    setUpdateText("");
    setVersion((value) => value + 1);
  }

  function submitComment(event: React.FormEvent) {
    event.preventDefault();
    if (!commentText.trim()) return;
    addComment({
      task_id: currentTask.id,
      parent_comment_id: null,
      content: commentText,
      mentioned_user_ids: [],
      created_by: currentUser.id,
    });
    setCommentText("");
    setVersion((value) => value + 1);
  }

  function submitReply(event: React.FormEvent, parentCommentId: string) {
    event.preventDefault();
    if (!replyText.trim()) return;
    addComment({
      task_id: currentTask.id,
      parent_comment_id: parentCommentId,
      content: replyText,
      mentioned_user_ids: [],
      created_by: currentUser.id,
    });
    setReplyText("");
    setReplyingCommentId(null);
    setVersion((value) => value + 1);
  }

  function likeComment(commentId: string) {
    toggleCommentLike(commentId, currentUser.id);
    setVersion((value) => value + 1);
  }

  function removeComment(comment: Comment) {
    if (!canDeleteComment(comment, currentUser)) return;
    if (!window.confirm("确认删除该评论及其回复？")) return;
    deleteComment(comment.id);
    if (replyingCommentId === comment.id) {
      setReplyingCommentId(null);
      setReplyText("");
    }
    setVersion((value) => value + 1);
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setUploadError("");
    try {
      for (const file of Array.from(files)) {
        await uploadTaskAttachment({
          taskId: currentTask.id,
          file,
          uploadedBy: currentUser.id,
        });
      }
      setVersion((value) => value + 1);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "附件上传失败");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function downloadAttachment(attachment: Attachment) {
    try {
      await openAttachment(attachment);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "附件打开失败");
    }
  }

  async function deleteFile(attachment: Attachment) {
    if (!window.confirm("确认删除该附件？")) return;
    try {
      await removeTaskAttachment(attachment);
      setVersion((value) => value + 1);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "附件删除失败");
    }
  }

  return (
    <>
      <PageHeader
        title={currentTask.title}
        description={`${currentTask.task_code} · ${project?.project_name ?? ""} · ${category?.category_name ?? ""}`}
        action={
          <>
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4" />
              返回
            </Button>
            {canEditTask(currentTask, currentUser) ? (
              <Link className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium shadow-sm hover:bg-muted" href={`/tasks/${currentTask.id}/edit`}>
                <PencilLine className="h-4 w-4" />
                编辑
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_390px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>最新进展</CardTitle>
              {isTaskOverdue(currentTask) ? <Badge tone="red">已逾期</Badge> : null}
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-7">{currentTask.progress_summary}</p>
              {currentTask.risk_description ? (
                <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {currentTask.risk_description}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <TaskProgressGraph data={data} task={currentTask} />
          <ParticipantProgressBoard data={data} task={currentTask} />

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>附件材料</CardTitle>
              <Button disabled={uploading} size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4" />
                {uploading ? "上传中" : "上传附件"}
              </Button>
              <input
                ref={fileInputRef}
                className="hidden"
                multiple
                type="file"
                onChange={(event) => void handleFiles(event.target.files)}
              />
            </CardHeader>
            <CardContent>
              {uploadError ? <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{uploadError}</div> : null}
              {attachments.length === 0 ? (
                <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  暂无附件，可上传 Word、Excel、PDF、图片等过程材料。
                </div>
              ) : (
                <div className="space-y-2">
                  {attachments.map((attachment) => {
                    const uploader = data.profiles.find((profile) => profile.id === attachment.uploaded_by);
                    return (
                      <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3" key={attachment.id}>
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
                            <FileText className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{attachment.file_name}</div>
                            <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                              <span>{formatFileSize(attachment.file_size)}</span>
                              <span>{uploader?.name ?? "未知上传人"}</span>
                              <span>{new Date(attachment.uploaded_at).toLocaleDateString("zh-CN")}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button size="icon" variant="ghost" title="打开附件" onClick={() => void downloadAttachment(attachment)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" title="删除附件" onClick={() => void deleteFile(attachment)}>
                            <Trash2 className="h-4 w-4 text-red-700" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>进展时间线</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {updates.map((update) => {
                  const creator = data.profiles.find((profile) => profile.id === update.created_by);
                  const node = update.process_node_id ? nodes.find((item) => item.id === update.process_node_id) : null;
                  return (
                    <div className="border-l-2 border-primary pl-4" key={update.id}>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{creator?.name}</span>
                        <span className="text-muted-foreground">{new Date(update.created_at).toLocaleString("zh-CN")}</span>
                        {node ? <Badge tone="blue">{node.title}</Badge> : null}
                        {update.new_status ? <StatusBadge status={update.new_status} /> : null}
                        {update.new_node_status ? <Badge tone="teal">{processNodeStatusLabel(update.new_node_status)}</Badge> : null}
                      </div>
                      <p className="mt-2 text-sm leading-7">{update.update_content}</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>协同与评论</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="mb-4 grid gap-3" onSubmit={submitComment}>
                <Textarea placeholder="记录会议口径、协同反馈或补充说明" value={commentText} onChange={(event) => setCommentText(event.target.value)} />
                <div className="flex justify-end">
                  <Button type="submit" variant="outline">
                    <MessageSquarePlus className="h-4 w-4" />
                    添加评论
                  </Button>
                </div>
              </form>
              <div className="space-y-3">
                {rootComments.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    暂无评论
                  </div>
                ) : null}
                {rootComments.map((comment) => (
                  <CommentThread
                    canRemove={canDeleteComment(comment, currentUser)}
                    comment={comment}
                    currentUserId={currentUser.id}
                    creatorName={data.profiles.find((profile) => profile.id === comment.created_by)?.name ?? "未知人员"}
                    key={comment.id}
                    replies={(repliesByComment[comment.id] ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at))}
                    replyText={replyingCommentId === comment.id ? replyText : ""}
                    replying={replyingCommentId === comment.id}
                    users={data.profiles}
                    onCancelReply={() => {
                      setReplyingCommentId(null);
                      setReplyText("");
                    }}
                    onDelete={removeComment}
                    onLike={likeComment}
                    onReply={() => {
                      setReplyingCommentId(comment.id);
                      setReplyText("");
                    }}
                    onReplyTextChange={setReplyText}
                    onSubmitReply={(event) => submitReply(event, comment.id)}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>基础信息</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <Info label="牵头负责人" value={owner?.name ?? "-"} />
              <Info
                label="参与人"
                value={
                  participants
                    .map((participant) => {
                      const profile = data.profiles.find((item) => item.id === participant.user_id);
                      return `${profile?.name ?? "未知"}(${participantRoleLabel(participant.role)})`;
                    })
                    .join("、") || "-"
                }
              />
              <div className="flex items-center justify-between"><span className="text-muted-foreground">状态</span><StatusBadge status={currentTask.status} /></div>
              <div className="flex items-center justify-between"><span className="text-muted-foreground">优先级</span><PriorityBadge priority={currentTask.priority} /></div>
              <Info label="时间要求" value={currentTask.deadline ? formatDate(currentTask.deadline) : currentTask.deadline_text} danger={isTaskOverdue(currentTask)} />
              <Info label="重点督办" value={currentTask.is_key_task ? "是" : "否"} />
              <Info label="领导关注" value={currentTask.need_leader_attention ? "是" : "否"} />
              <Info label="附件数量" value={`${attachments.length} 个`} />
              <Info label="创建时间" value={new Date(currentTask.created_at).toLocaleDateString("zh-CN")} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center gap-2">
              <Paperclip className="h-4 w-4 text-muted-foreground" />
              <CardTitle>更新进展</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="grid gap-3" onSubmit={submitUpdate}>
                <Field label="更新范围">
                  <Select value={updateTarget} onChange={(event) => setUpdateTarget(event.target.value)}>
                    <option value="overall">事项整体进展</option>
                    {nodes.map((node) => (
                      <option key={node.id} value={node.id}>{node.title}</option>
                    ))}
                  </Select>
                </Field>
                {updateTarget === "overall" ? (
                  <Field label="事项状态">
                    <Select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as TaskStatus)}>
                      {Object.entries(statusLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </Select>
                  </Field>
                ) : (
                  <Field label="节点状态">
                    <Select value={nextNodeStatus} onChange={(event) => setNextNodeStatus(event.target.value as ProcessNodeStatus)}>
                      <option value="active">进行中</option>
                      <option value="blocked">卡住</option>
                      <option value="completed">已完成</option>
                      <option value="skipped">跳过</option>
                    </Select>
                  </Field>
                )}
                <Field label="进展说明">
                  <Textarea value={updateText} onChange={(event) => setUpdateText(event.target.value)} />
                </Field>
                <Button type="submit">
                  <Save className="h-4 w-4" />
                  保存进展
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Info({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={danger ? "text-right font-semibold text-red-700" : "text-right font-medium"}>{value}</span>
    </div>
  );
}

function CommentThread({
  canRemove,
  comment,
  creatorName,
  currentUserId,
  replies,
  replying,
  replyText,
  users,
  onCancelReply,
  onDelete,
  onLike,
  onReply,
  onReplyTextChange,
  onSubmitReply,
}: {
  canRemove: boolean;
  comment: Comment;
  creatorName: string;
  currentUserId: string;
  replies: Comment[];
  replying: boolean;
  replyText: string;
  users: Profile[];
  onCancelReply: () => void;
  onDelete: (comment: Comment) => void;
  onLike: (commentId: string) => void;
  onReply: () => void;
  onReplyTextChange: (value: string) => void;
  onSubmitReply: (event: React.FormEvent) => void;
}) {
  const liked = (comment.liked_by_user_ids ?? []).includes(currentUserId);
  return (
    <div className="rounded-md border border-border p-3">
      <CommentBody
        canRemove={canRemove}
        comment={comment}
        creatorName={creatorName}
        currentUserId={currentUserId}
        liked={liked}
        onDelete={onDelete}
        onLike={onLike}
        onReply={onReply}
      />

      {replying ? (
        <form className="mt-3 grid gap-2 rounded-md bg-muted/40 p-3" onSubmit={onSubmitReply}>
          <Textarea
            className="min-h-20"
            placeholder={`回复 ${creatorName}`}
            value={replyText}
            onChange={(event) => onReplyTextChange(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onCancelReply}>取消</Button>
            <Button type="submit" variant="outline">
              <Reply className="h-4 w-4" />
              回复
            </Button>
          </div>
        </form>
      ) : null}

      {replies.length > 0 ? (
        <div className="mt-3 space-y-2 border-l border-border pl-3">
          {replies.map((reply) => {
            const replyCreator = users.find((user) => user.id === reply.created_by);
            return (
              <div className="rounded-md bg-muted/40 p-3" key={reply.id}>
                <CommentBody
                  canRemove={reply.created_by === currentUserId || canRemove}
                  comment={reply}
                  creatorName={replyCreator?.name ?? "未知人员"}
                  currentUserId={currentUserId}
                  liked={(reply.liked_by_user_ids ?? []).includes(currentUserId)}
                  compact
                  onDelete={onDelete}
                  onLike={onLike}
                />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function CommentBody({
  canRemove,
  comment,
  compact,
  creatorName,
  liked,
  onDelete,
  onLike,
  onReply,
}: {
  canRemove: boolean;
  comment: Comment;
  compact?: boolean;
  creatorName: string;
  currentUserId: string;
  liked: boolean;
  onDelete: (comment: Comment) => void;
  onLike: (commentId: string) => void;
  onReply?: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{creatorName}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{new Date(comment.created_at).toLocaleString("zh-CN")}</div>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" type="button" variant={liked ? "secondary" : "ghost"} onClick={() => onLike(comment.id)}>
            <ThumbsUp className="h-4 w-4" />
            {(comment.liked_by_user_ids ?? []).length}
          </Button>
          {onReply ? (
            <Button size="sm" type="button" variant="ghost" onClick={onReply}>
              <Reply className="h-4 w-4" />
              回复
            </Button>
          ) : null}
          {canRemove ? (
            <Button size="sm" type="button" variant="ghost" onClick={() => onDelete(comment)}>
              <Trash2 className="h-4 w-4 text-red-700" />
              删除
            </Button>
          ) : null}
        </div>
      </div>
      <p className={compact ? "mt-2 text-sm leading-6 text-muted-foreground" : "mt-2 text-sm leading-7 text-muted-foreground"}>
        {comment.content}
      </p>
    </>
  );
}
