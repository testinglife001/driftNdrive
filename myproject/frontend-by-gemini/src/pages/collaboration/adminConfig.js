import { ENDPOINTS } from "../../api/endpoints";

export const taskStatusOptions = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "review", label: "In Review" },
  { value: "done", label: "Done" },
];

export const collaborationModelConfig = {
  organizations: {
    title: "Organizations",
    endpoint: ENDPOINTS.COLLAB_ORGANIZATIONS,
    listFields: ["name", "owner"],
    fields: [
      { name: "name", required: true },
      { name: "slug" },
      { name: "description", type: "textarea", rows: 3 },
      { name: "owner", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  workspaces: {
    title: "Workspaces",
    endpoint: ENDPOINTS.COLLAB_WORKSPACES,
    listFields: ["name", "organization", "timezone"],
    fields: [
      { name: "organization", type: "select", optionsEndpoint: ENDPOINTS.COLLAB_ORGANIZATIONS, optionLabelKey: "name" },
      { name: "name", required: true },
      { name: "slug" },
      { name: "description", type: "textarea", rows: 3 },
      { name: "owner", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "timezone" },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  workspaceRoles: {
    title: "Workspace Roles",
    endpoint: ENDPOINTS.COLLAB_WORKSPACE_ROLES,
    listFields: ["workspace", "name", "is_default"],
    fields: [
      { name: "workspace", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACES, optionLabelKey: "name" },
      { name: "name", required: true },
      { name: "permissions", type: "json" },
      { name: "is_default", type: "checkbox" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  teamMembers: {
    title: "Team Members",
    endpoint: ENDPOINTS.COLLAB_TEAM_MEMBERS,
    listFields: ["workspace", "user", "role"],
    fields: [
      { name: "workspace", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACES, optionLabelKey: "name" },
      { name: "user", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "role" },
      { name: "custom_role", type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACE_ROLES, optionLabelKey: "name" },
      { name: "joined_at", type: "datetime" },
    ],
  },
  workspaceInvites: {
    title: "Workspace Invites",
    endpoint: ENDPOINTS.COLLAB_WORKSPACE_INVITES,
    listFields: ["workspace", "email", "role"],
    fields: [
      { name: "workspace", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACES, optionLabelKey: "name" },
      { name: "email", required: true },
      { name: "role" },
      { name: "token", required: true },
      { name: "invited_by", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "accepted_at", type: "datetime" },
    ],
  },
  tasks: {
    title: "Tasks",
    endpoint: ENDPOINTS.COLLAB_TASKS,
    listFields: ["workspace", "title", "status"],
    fields: [
      { name: "workspace", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACES, optionLabelKey: "name" },
      { name: "title", required: true },
      { name: "description", type: "textarea", rows: 3 },
      { name: "assigned_to", type: "select", optionsEndpoint: ENDPOINTS.COLLAB_TEAM_MEMBERS, optionLabelKey: "id" },
      { name: "due_date", type: "datetime" },
      { name: "status", type: "select", options: taskStatusOptions },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  taskComments: {
    title: "Task Comments",
    endpoint: ENDPOINTS.COLLAB_TASK_COMMENTS,
    listFields: ["task", "author"],
    fields: [
      { name: "task", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_TASKS, optionLabelKey: "title" },
      { name: "author", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_TEAM_MEMBERS, optionLabelKey: "id" },
      { name: "text", type: "textarea", rows: 3, required: true },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  activityLogs: {
    title: "Activity Logs",
    endpoint: ENDPOINTS.COLLAB_ACTIVITY_LOGS,
    listFields: ["workspace", "action", "actor"],
    fields: [
      { name: "workspace", required: true, type: "select", optionsEndpoint: ENDPOINTS.COLLAB_WORKSPACES, optionLabelKey: "name" },
      { name: "actor", type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "action", required: true },
      { name: "object_id" },
      { name: "object_type" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
};
