import api from "./axios";
import { ENDPOINTS } from "./endpoints";

const accountsApi = {
  getUsers: (params) => api.get(ENDPOINTS.USERS, { params }),
  getProfile: () => api.get(ENDPOINTS.PROFILE),
  updateProfile: (data) => api.patch(ENDPOINTS.PROFILE, data),
  getSessions: () => api.get(ENDPOINTS.ACCOUNT_SESSIONS),
  revokeSession: (jti) => api.post(ENDPOINTS.ACCOUNT_SESSIONS_REVOKE, { jti }),
  revokeAllSessions: () => api.post(ENDPOINTS.ACCOUNT_SESSIONS_REVOKE_ALL, {}),
  reauthSession: (data) => api.post(ENDPOINTS.ACCOUNT_SESSIONS_REAUTH, data),
};

export default accountsApi;
