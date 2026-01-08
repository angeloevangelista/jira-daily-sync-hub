export interface JiraIssue {
  id: string;
  key: string;
  summary: string;
  status: string;
  assignee: string;
  assigneeAvatar?: string;
  priority: string;
}

export interface BoardData {
  name: string;
  issues: JiraIssue[];
  users: string[];
}

export interface SyncState {
  highlightedUser: string | null;
  activeUsers: string[];
}

export interface HostCredentials {
  domain: string;
  email: string;
  apiToken: string;
  boardId: string;
}

export interface RoomSession {
  roomId: string;
  role: AppRole;
  userName?: string;
}

export enum AppRole {
  HOST = "HOST",
  MEMBER = "MEMBER",
}
