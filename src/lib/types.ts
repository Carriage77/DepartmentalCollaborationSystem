export type Role = "admin" | "leader" | "member" | "viewer";

export type TaskStatus =
  | "pending"
  | "in_progress"
  | "waiting_external"
  | "waiting_leader"
  | "risk"
  | "completed"
  | "paused"
  | "cancelled";

export type Priority = "low" | "medium" | "high" | "urgent";

export type RiskLevel = "none" | "low" | "medium" | "high";

export type ParticipantRole = "lead" | "responsible" | "collaborator" | "reviewer";

export type ParticipantStatus = "pending" | "in_progress" | "blocked" | "completed";

export type ProcessNodeStatus = "pending" | "active" | "blocked" | "completed" | "skipped";

export type Project = {
  id: string;
  project_name: string;
  description?: string;
  status: "active" | "paused" | "archived";
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  category_name: string;
  sort_order: number;
  description?: string;
};

export type Profile = {
  id: string;
  name: string;
  real_name?: string;
  nickname?: string;
  email: string;
  phone?: string;
  role: Role;
  department: string;
  position: string;
  avatar?: string;
  status: "active" | "disabled";
};

export type Task = {
  id: string;
  task_code: string;
  project_id: string;
  category_id: string;
  title: string;
  description: string;
  owner_id: string;
  collaborator_ids: string[];
  priority: Priority;
  status: TaskStatus;
  deadline: string | null;
  deadline_text: string;
  is_key_task: boolean;
  need_leader_attention: boolean;
  risk_level: RiskLevel;
  risk_description?: string;
  progress_summary: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
};

export type TaskUpdate = {
  id: string;
  task_id: string;
  process_node_id?: string | null;
  participant_id?: string | null;
  update_content: string;
  update_type: "progress" | "status_change" | "completion" | "import";
  old_status?: TaskStatus;
  new_status?: TaskStatus;
  old_node_status?: ProcessNodeStatus;
  new_node_status?: ProcessNodeStatus;
  created_by: string;
  created_at: string;
};

export type TaskParticipant = {
  id: string;
  task_id: string;
  user_id: string;
  role: ParticipantRole;
  status: ParticipantStatus;
  progress_percent: number;
  current_note?: string;
  due_date?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskProcessNode = {
  id: string;
  task_id: string;
  title: string;
  description?: string;
  status: ProcessNodeStatus;
  assignee_ids: string[];
  sort_order: number;
  due_date?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskProcessEdge = {
  id: string;
  task_id: string;
  source_node_id: string;
  target_node_id: string;
  created_at: string;
};

export type TaskRelation = {
  id: string;
  parent_task_id: string;
  child_task_id: string;
  sort_order: number;
  relation_type: "subtask";
  dependency_type: "sequential";
  created_at: string;
  updated_at: string;
};

export type Comment = {
  id: string;
  task_id: string;
  parent_comment_id?: string | null;
  content: string;
  mentioned_user_ids: string[];
  liked_by_user_ids: string[];
  created_by: string;
  created_at: string;
};

export type Attachment = {
  id: string;
  task_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size?: number;
  storage_path?: string;
  storage_provider?: "local" | "supabase";
  uploaded_by: string;
  uploaded_at: string;
};

export type CollaborationRequest = {
  id: string;
  task_id: string;
  requester_id: string;
  assignee_id: string;
  request_content: string;
  due_date?: string;
  status: "open" | "responded" | "completed" | "cancelled";
  response_content?: string;
  created_at: string;
  completed_at?: string;
};

export type PointRecord = {
  id: string;
  user_id: string;
  task_id?: string;
  points: number;
  reason: string;
  created_by: string;
  created_at: string;
};

export type AppData = {
  projects: Project[];
  categories: Category[];
  profiles: Profile[];
  tasks: Task[];
  updates: TaskUpdate[];
  taskParticipants: TaskParticipant[];
  taskProcessNodes: TaskProcessNode[];
  taskProcessEdges: TaskProcessEdge[];
  taskRelations: TaskRelation[];
  comments: Comment[];
  attachments: Attachment[];
  collaborationRequests: CollaborationRequest[];
  points: PointRecord[];
};

export type TaskFilters = {
  projectId?: string;
  categoryId?: string;
  ownerId?: string;
  participantId?: string;
  currentNodeStatus?: ProcessNodeStatus | "all";
  blockedFlow?: "all" | "yes" | "no";
  status?: TaskStatus | "all";
  priority?: Priority | "all";
  keyword?: string;
  overdue?: "all" | "yes" | "no";
  keyTask?: "all" | "yes" | "no";
};
