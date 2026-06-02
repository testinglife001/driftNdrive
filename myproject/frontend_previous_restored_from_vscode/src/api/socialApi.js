import api from "./axios";
import { ENDPOINTS } from "./endpoints";

const socialApi = {
  // Platforms & Accounts
  getPlatforms: () => api.get(ENDPOINTS.SOCIAL_PLATFORMS),
  createPlatform: (data) => api.post(ENDPOINTS.SOCIAL_PLATFORMS, data),
  updatePlatform: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_PLATFORMS}${id}/`, data),
  deletePlatform: (id) => api.delete(`${ENDPOINTS.SOCIAL_PLATFORMS}${id}/`),
  getAccounts: () => api.get(ENDPOINTS.SOCIAL_ACCOUNTS),
  createAccount: (data) => api.post(ENDPOINTS.SOCIAL_ACCOUNTS, data),
  getAccount: (id) => api.get(ENDPOINTS.SOCIAL_ACCOUNT_DETAIL(id)),
  deleteAccount: (id) => api.delete(ENDPOINTS.SOCIAL_ACCOUNT_DETAIL(id)),
  
  // Posts
  getPosts: (params) => api.get(ENDPOINTS.SOCIAL_POSTS, { params }),
  getPost: (id) => api.get(ENDPOINTS.SOCIAL_POST_DETAIL(id)),
  createPost: (data) => api.post(ENDPOINTS.SOCIAL_POSTS, data),
  updatePost: (id, data) => api.patch(ENDPOINTS.SOCIAL_POST_DETAIL(id), data),
  deletePost: (id) => api.delete(ENDPOINTS.SOCIAL_POST_DETAIL(id)),
  bulkSchedulePosts: (data) => api.post(ENDPOINTS.SOCIAL_POST_BULK_SCHEDULE, data),
  bulkDryRunPosts: (data) => api.post(ENDPOINTS.SOCIAL_POST_BULK_DRY_RUN, data),
  getPostPresence: (id) => api.get(ENDPOINTS.SOCIAL_POST_PRESENCE(id)),
  updatePostPresence: (id, data) => api.post(ENDPOINTS.SOCIAL_POST_PRESENCE(id), data),
  leavePostPresence: (id) => api.delete(ENDPOINTS.SOCIAL_POST_PRESENCE(id)),
  publishNow: (id, config) => api.post(ENDPOINTS.SOCIAL_PUBLISH_NOW(id), {}, config || {}),
  retryPublish: (id, config) => api.post(ENDPOINTS.SOCIAL_RETRY_PUBLISH(id), {}, config || {}),
  forceRetry: (id, config) => api.post(ENDPOINTS.SOCIAL_FORCE_RETRY(id), {}, config || {}),
  requeueFailed: (data, config) => api.post(ENDPOINTS.SOCIAL_REQUEUE_FAILED, data, config || {}),
  generateAI: (id) => api.post(ENDPOINTS.SOCIAL_GENERATE_AI(id)),
  generateVariations: (id, data) => api.post(ENDPOINTS.SOCIAL_GENERATE_VARIATIONS(id), data),
  generateVariationsPreview: (data) => api.post(ENDPOINTS.SOCIAL_GENERATE_VARIATIONS_PREVIEW, data),
  generateContent: (id, data) => api.post(ENDPOINTS.SOCIAL_GENERATE_CONTENT(id), data),
  validateContent: (id) => api.post(ENDPOINTS.SOCIAL_VALIDATE_CONTENT(id)),
  getRetryPolicy: (params) => api.get(ENDPOINTS.SOCIAL_RETRY_POLICY, { params }),
  updateRetryPolicy: (data, params) => api.post(ENDPOINTS.SOCIAL_RETRY_POLICY, data, { params }),
  getRetryPolicyRevisions: (params) => api.get(ENDPOINTS.SOCIAL_RETRY_POLICY_REVISIONS, { params }),
  getQueueJobMonitor: (params) => api.get(ENDPOINTS.SOCIAL_QUEUE_JOB_MONITOR, { params }),
  backfillMissedPosts: (data, config) => api.post(ENDPOINTS.SOCIAL_BACKFILL_MISSED, data, config || {}),
  getSecurityStatus: (params) => api.get(ENDPOINTS.SOCIAL_SECURITY_STATUS, { params }),
  verifyTwoFactor: (data) => api.post(ENDPOINTS.SOCIAL_VERIFY_2FA, data),
  getSecurityAlerts: (params) => api.get(ENDPOINTS.SOCIAL_SECURITY_ALERTS, { params }),
  runIncidentAction: (data) => api.post(ENDPOINTS.SOCIAL_INCIDENT_ACTION, data),
  getIncidentExport: (params) => api.get(ENDPOINTS.SOCIAL_INCIDENT_EXPORT, { params }),
  getPostComments: (params) => api.get(ENDPOINTS.SOCIAL_POST_COMMENTS, { params }),
  createPostComment: (data) => api.post(ENDPOINTS.SOCIAL_POST_COMMENTS, data),
  getPostRevisions: (params) => api.get(ENDPOINTS.SOCIAL_POST_REVISIONS, { params }),
  getPublishAttemptLogs: (params) => api.get(ENDPOINTS.SOCIAL_PUBLISH_ATTEMPT_LOGS, { params }),
  getAdminOpsSummary: (params) => api.get(ENDPOINTS.SOCIAL_ADMIN_OPS_SUMMARY, { params }),

  // Workspaces & Team
  getWorkspaces: (params) => api.get(ENDPOINTS.SOCIAL_WORKSPACES, { params }),
  createWorkspace: (data) => api.post(ENDPOINTS.SOCIAL_WORKSPACES, data),
  updateWorkspace: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_WORKSPACES}${id}/`, data),
  deleteWorkspace: (id) => api.delete(`${ENDPOINTS.SOCIAL_WORKSPACES}${id}/`),
  getOrganizations: (params) => api.get(ENDPOINTS.SOCIAL_ORGANIZATIONS, { params }),
  createOrganization: (data) => api.post(ENDPOINTS.SOCIAL_ORGANIZATIONS, data),
  updateOrganization: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_ORGANIZATIONS}${id}/`, data),
  deleteOrganization: (id) => api.delete(`${ENDPOINTS.SOCIAL_ORGANIZATIONS}${id}/`),
  getWorkspaceMembers: (workspaceId) => api.get(ENDPOINTS.SOCIAL_WORKSPACE_MEMBERS(workspaceId)),
  getTeamMembers: (params) => api.get(ENDPOINTS.SOCIAL_TEAM_MEMBERS, { params }),
  createTeamMember: (data) => api.post(ENDPOINTS.SOCIAL_TEAM_MEMBERS, data),
  updateTeamMember: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_TEAM_MEMBERS}${id}/`, data),
  deleteTeamMember: (id) => api.delete(`${ENDPOINTS.SOCIAL_TEAM_MEMBERS}${id}/`),
  getWorkspaceRoles: (params) => api.get(ENDPOINTS.SOCIAL_WORKSPACE_ROLES, { params }),
  createWorkspaceRole: (data) => api.post(ENDPOINTS.SOCIAL_WORKSPACE_ROLES, data),
  updateWorkspaceRole: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_WORKSPACE_ROLES}${id}/`, data),
  deleteWorkspaceRole: (id) => api.delete(`${ENDPOINTS.SOCIAL_WORKSPACE_ROLES}${id}/`),
  getWorkspaceInvites: (params) => api.get(ENDPOINTS.SOCIAL_WORKSPACE_INVITES, { params }),
  createWorkspaceInvite: (data) => api.post(ENDPOINTS.SOCIAL_WORKSPACE_INVITES, data),
  deleteWorkspaceInvite: (id) => api.delete(ENDPOINTS.SOCIAL_WORKSPACE_INVITE_DETAIL(id)),
  acceptWorkspaceInvite: (id) => api.post(ENDPOINTS.SOCIAL_WORKSPACE_INVITE_ACCEPT(id)),
  getWorkspaceCredentials: (params) => api.get(ENDPOINTS.SOCIAL_WORKSPACE_CREDENTIALS, { params }),
  createWorkspaceCredentials: (data) => api.post(ENDPOINTS.SOCIAL_WORKSPACE_CREDENTIALS, data),
  updateWorkspaceCredentials: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_WORKSPACE_CREDENTIALS}${id}/`, data),
  getTasks: (params) => api.get(ENDPOINTS.SOCIAL_TASKS, { params }),
  createTask: (data) => api.post(ENDPOINTS.SOCIAL_TASKS, data),
  updateTask: (id, data) => api.patch(ENDPOINTS.SOCIAL_TASK_DETAIL(id), data),
  deleteTask: (id) => api.delete(ENDPOINTS.SOCIAL_TASK_DETAIL(id)),
  getTaskComments: (params) => api.get(ENDPOINTS.SOCIAL_TASK_COMMENTS, { params }),
  createTaskComment: (data) => api.post(ENDPOINTS.SOCIAL_TASK_COMMENTS, data),

  // Campaigns
  getCampaigns: (params) => api.get(ENDPOINTS.SOCIAL_CAMPAIGNS, { params }),
  getCampaign: (id) => api.get(ENDPOINTS.SOCIAL_CAMPAIGN_DETAIL(id)),
  createCampaign: (data) => api.post(ENDPOINTS.SOCIAL_CAMPAIGNS, data),
  updateCampaign: (id, data) => api.patch(ENDPOINTS.SOCIAL_CAMPAIGN_DETAIL(id), data),
  deleteCampaign: (id) => api.delete(ENDPOINTS.SOCIAL_CAMPAIGN_DETAIL(id)),
  getCampaignPosts: (params) => api.get(ENDPOINTS.SOCIAL_CAMPAIGN_POSTS, { params }),
  createCampaignPost: (data) => api.post(ENDPOINTS.SOCIAL_CAMPAIGN_POSTS, data),
  deleteCampaignPost: (id) => api.delete(`${ENDPOINTS.SOCIAL_CAMPAIGN_POSTS}${id}/`),
  getCampaignBudgets: (params) => api.get(ENDPOINTS.SOCIAL_CAMPAIGN_BUDGETS, { params }),
  createCampaignBudget: (data) => api.post(ENDPOINTS.SOCIAL_CAMPAIGN_BUDGETS, data),
  updateCampaignBudget: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_CAMPAIGN_BUDGETS}${id}/`, data),
  deleteCampaignBudget: (id) => api.delete(`${ENDPOINTS.SOCIAL_CAMPAIGN_BUDGETS}${id}/`),

  // Media
  getMedia: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA, { params }),
  getMediaItem: (id) => api.get(ENDPOINTS.SOCIAL_MEDIA_DETAIL(id)),
  uploadMedia: (data) => api.post(ENDPOINTS.SOCIAL_MEDIA, data, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getMediaAssets: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA_ASSETS, { params }),
  uploadMediaAsset: (file, { folder, tags } = {}) => {
    const form = new FormData();
    form.append("file", file);
    if (folder) form.append("folder", folder);
    (tags || []).forEach((tagId) => {
      form.append("tags", tagId);
    });
    return api.post(ENDPOINTS.SOCIAL_MEDIA_ASSETS, form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  getMediaFolders: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA_FOLDERS, { params }),
  createMediaFolder: (data) => api.post(ENDPOINTS.SOCIAL_MEDIA_FOLDERS, data),
  getMediaUsage: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA_USAGE, { params }),
  getMediaTags: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA_TAGS, { params }),
  deleteMedia: (id) => api.delete(ENDPOINTS.SOCIAL_MEDIA_DETAIL(id)),
  getPostMedia: (params) => api.get(ENDPOINTS.SOCIAL_MEDIA, { params }),
  uploadPostMedia: (data) => api.post(ENDPOINTS.SOCIAL_MEDIA, data, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  deletePostMedia: (id) => api.delete(ENDPOINTS.SOCIAL_MEDIA_DETAIL(id)),

  // Templates, Tags, Hashtags
  getTemplates: () => api.get(ENDPOINTS.SOCIAL_TEMPLATES),
  getTags: () => api.get(ENDPOINTS.SOCIAL_TAGS),
  getHashtags: () => api.get(ENDPOINTS.SOCIAL_HASHTAGS),

  // Analytics & Automation
  getAnalytics: (params) => api.get(ENDPOINTS.SOCIAL_ANALYTICS, { params }),
  getWorkspaceRollups: () => api.get(ENDPOINTS.SOCIAL_ROLLUPS_WORKSPACES),
  getAutomationRules: () => api.get(ENDPOINTS.SOCIAL_AUTOMATION),
  getAutomationBestTime: (params) => api.get(ENDPOINTS.SOCIAL_AUTOMATION_BEST_TIME, { params }),
  getAutomationAiRecommendations: (data) => api.post(ENDPOINTS.SOCIAL_AUTOMATION_AI_RECOMMENDATIONS, data),
  getActivityLogs: (params) => api.get(ENDPOINTS.SOCIAL_ACTIVITY_LOGS, { params }),
  getComplianceAlerts: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_ALERTS, { params }),
  getPolicyHistory: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_POLICIES, { params }),
  getAuditLogs: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_AUDIT, { params }),
  getRiskScores: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_RISK_SCORES, { params }),
  getAutomationSettings: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_SETTINGS, { params }),
  updateAutomationSetting: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_COMPLIANCE_SETTINGS}${id}/`, data),
  createAutomationSetting: (data) => api.post(ENDPOINTS.SOCIAL_COMPLIANCE_SETTINGS, data),
  getComplianceAccessEvents: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_ACCESS_EVENTS, { params }),
  getComplianceAccessSummary: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_ACCESS_EVENTS_SUMMARY, { params }),
  getRetentionPolicies: (params) => api.get(ENDPOINTS.SOCIAL_COMPLIANCE_RETENTION_POLICIES, { params }),
  createRetentionPolicy: (data) => api.post(ENDPOINTS.SOCIAL_COMPLIANCE_RETENTION_POLICIES, data),
  updateRetentionPolicy: (id, data) => api.patch(`${ENDPOINTS.SOCIAL_COMPLIANCE_RETENTION_POLICIES}${id}/`, data),
  runRetentionCleanup: (id, data) => api.post(ENDPOINTS.SOCIAL_COMPLIANCE_RETENTION_POLICY_CLEANUP(id), data),

  // Integrations
  getIntegrations: (params) => api.get(ENDPOINTS.SOCIAL_INTEGRATIONS, { params }),
  updateIntegration: (key, data, params) => api.post(ENDPOINTS.SOCIAL_INTEGRATION_DETAIL(key), data, { params }),
  testIntegration: (key, data, params) => api.post(ENDPOINTS.SOCIAL_INTEGRATION_TEST(key), data || {}, { params }),
  getIntegrationEventLogs: (params) => api.get(ENDPOINTS.SOCIAL_INTEGRATION_EVENT_LOGS, { params }),
  retryIntegrationEventLog: (id) => api.post(ENDPOINTS.SOCIAL_INTEGRATION_EVENT_LOG_RETRY(id)),

  // Dev helpers
  seedDemoAccounts: () => api.post(ENDPOINTS.DEV_SEED),
};

export default socialApi;
