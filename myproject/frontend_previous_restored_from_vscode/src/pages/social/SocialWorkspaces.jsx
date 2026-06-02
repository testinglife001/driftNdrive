import React, { useEffect, useMemo, useState } from "react";
import socialApi from "../../api/socialApi";
import accountsApi from "../../api/accountsApi";
import Button from "../../components/ui/Button";

const PERMISSION_KEYS = [
  { key: "view_posts", label: "View all posts" },
  { key: "create_posts", label: "Create & edit posts" },
  { key: "review_posts", label: "Review posts" },
  { key: "approve_posts", label: "Approve posts" },
  { key: "publish_posts", label: "Publish posts" },
  { key: "manage_users", label: "Manage workspace users" },
  { key: "manage_roles", label: "Manage roles & permissions" },
  { key: "manage_platforms", label: "Connect platforms" },
  { key: "view_logs", label: "View publish logs" },
  { key: "manage_content", label: "Manage creative assets" },
];

const PERMISSION_TEMPLATES = {
  owner: {
    view_posts: true,
    create_posts: true,
    review_posts: true,
    approve_posts: true,
    publish_posts: true,
    manage_users: true,
    manage_roles: true,
    manage_platforms: true,
    view_logs: true,
    manage_content: true,
  },
  admin: {
    view_posts: true,
    create_posts: true,
    review_posts: true,
    approve_posts: true,
    publish_posts: true,
    manage_users: true,
    manage_roles: true,
    manage_platforms: true,
    view_logs: true,
    manage_content: true,
  },
  manager: {
    view_posts: true,
    create_posts: true,
    review_posts: true,
    approve_posts: true,
    publish_posts: true,
    manage_users: true,
    manage_roles: false,
    manage_platforms: true,
    view_logs: true,
    manage_content: true,
  },
  editor: {
    view_posts: true,
    create_posts: true,
    review_posts: true,
    approve_posts: false,
    publish_posts: false,
    manage_users: false,
    manage_roles: false,
    manage_platforms: false,
    view_logs: true,
    manage_content: true,
  },
  viewer: {
    view_posts: true,
    create_posts: false,
    review_posts: false,
    approve_posts: false,
    publish_posts: false,
    manage_users: false,
    manage_roles: false,
    manage_platforms: false,
    view_logs: true,
    manage_content: false,
  },
};

const clonePermissions = (value) => {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (typeof value === "object") {
    return { ...value };
  }
  return {};
};

export default function SocialWorkspaces() {
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invites, setInvites] = useState([]);
  const [users, setUsers] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [roleCreating, setRoleCreating] = useState(false);
  const [memberCreating, setMemberCreating] = useState(false);
  const [inviteCreating, setInviteCreating] = useState(false);

  const [workspaceForm, setWorkspaceForm] = useState({ organization: "", name: "", description: "" });
  const [roleForm, setRoleForm] = useState({
    name: "",
    permissions: clonePermissions(PERMISSION_TEMPLATES.editor),
    is_default: false,
  });
  const [selectedRole, setSelectedRole] = useState(null);
  const [memberForm, setMemberForm] = useState({ user: "", role: "member", custom_role: "" });
  const [inviteForm, setInviteForm] = useState({ email: "", role: "member" });

  const selectedWorkspace = useMemo(
    () => workspaces.find((w) => String(w.id) === String(selectedWorkspaceId)),
    [workspaces, selectedWorkspaceId]
  );

  const loadWorkspaces = async () => {
    setLoading(true);
    try {
      const res = await socialApi.getWorkspaces();
      const list = res.data?.results || res.data || [];
      setWorkspaces(list);
      if (!selectedWorkspaceId && list.length) setSelectedWorkspaceId(list[0].id);
    } finally {
      setLoading(false);
    }
  };

  const loadOrganizations = async () => {
    const res = await socialApi.getOrganizations();
    setOrganizations(res.data?.results || res.data || []);
  };

  const loadMembers = async (workspaceId) => {
    if (!workspaceId) return;
    const res = await socialApi.getWorkspaceMembers(workspaceId);
    setMembers(res.data || []);
  };

  const loadRoles = async (workspaceId) => {
    if (!workspaceId) return;
    const res = await socialApi.getWorkspaceRoles({ workspace: workspaceId });
    setRoles(res.data?.results || res.data || []);
  };

  const loadInvites = async (workspaceId) => {
    if (!workspaceId) return;
    const res = await socialApi.getWorkspaceInvites({ workspace: workspaceId });
    setInvites(res.data?.results || res.data || []);
  };

  const loadUsers = async () => {
    const res = await accountsApi.getUsers();
    setUsers(res.data?.results || res.data || []);
  };

  const resetRoleForm = () => {
    setSelectedRole(null);
    setRoleForm({
      name: "",
      permissions: clonePermissions(PERMISSION_TEMPLATES.editor),
      is_default: false,
    });
  };

  const applyTemplate = (templateKey) => {
    const template = PERMISSION_TEMPLATES[templateKey];
    if (!template) return;
    setRoleForm((prev) => ({
      ...prev,
      permissions: clonePermissions(template),
    }));
  };

  const handleSelectRole = (role) => {
    if (!role) {
      resetRoleForm();
      return;
    }
    setSelectedRole(role);
    setRoleForm({
      name: role.name,
      permissions: clonePermissions(role.permissions),
      is_default: role.is_default,
    });
  };

  const togglePermission = (key) => {
    setRoleForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key],
      },
    }));
  };

  useEffect(() => {
    loadWorkspaces();
    loadUsers();
    loadOrganizations();
  }, []);

  useEffect(() => {
    if (!selectedWorkspaceId) return;
    loadMembers(selectedWorkspaceId);
    loadRoles(selectedWorkspaceId);
    loadInvites(selectedWorkspaceId);
  }, [selectedWorkspaceId]);

  useEffect(() => {
    resetRoleForm();
  }, [selectedWorkspaceId]);

  const handleCreateWorkspace = async () => {
    if (!workspaceForm.name.trim()) return;
    setCreating(true);
    try {
      await socialApi.createWorkspace(workspaceForm);
      setWorkspaceForm({ organization: "", name: "", description: "" });
      loadWorkspaces();
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRole = async () => {
    if (!roleForm.name.trim() || !selectedWorkspaceId) return;
    setRoleCreating(true);
    try {
      const payload = {
        workspace: selectedWorkspaceId,
        name: roleForm.name,
        permissions: clonePermissions(roleForm.permissions),
        is_default: roleForm.is_default,
      };
      if (selectedRole?.id) {
        await socialApi.updateWorkspaceRole(selectedRole.id, payload);
      } else {
        await socialApi.createWorkspaceRole(payload);
      }
      resetRoleForm();
      loadRoles(selectedWorkspaceId);
    } finally {
      setRoleCreating(false);
    }
  };

  const handleAddMember = async () => {
    if (!memberForm.user || !selectedWorkspaceId) return;
    setMemberCreating(true);
    try {
      await socialApi.createTeamMember({
        workspace: selectedWorkspaceId,
        user: memberForm.user,
        role: memberForm.role || "member",
        custom_role: memberForm.custom_role || null,
      });
      setMemberForm({ user: "", role: "member", custom_role: "" });
      loadMembers(selectedWorkspaceId);
    } finally {
      setMemberCreating(false);
    }
  };

  const handleRemoveMember = async (id) => {
    await socialApi.deleteTeamMember(id);
    loadMembers(selectedWorkspaceId);
  };

  const handleCreateInvite = async () => {
    if (!inviteForm.email || !selectedWorkspaceId) return;
    setInviteCreating(true);
    try {
      await socialApi.createWorkspaceInvite({
        workspace: selectedWorkspaceId,
        email: inviteForm.email,
        role: inviteForm.role || "member",
      });
      setInviteForm({ email: "", role: "member" });
      loadInvites(selectedWorkspaceId);
    } finally {
      setInviteCreating(false);
    }
  };

  const handleDeleteInvite = async (id) => {
    await socialApi.deleteWorkspaceInvite(id);
    loadInvites(selectedWorkspaceId);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Workspaces</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Create workspaces, roles, and assign users
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Create Workspace</div>
          <select
            value={workspaceForm.organization}
            onChange={(e) => setWorkspaceForm((p) => ({ ...p, organization: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          >
            <option value="">Select organization</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
          <input
            value={workspaceForm.name}
            onChange={(e) => setWorkspaceForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Workspace name"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <textarea
            value={workspaceForm.description}
            onChange={(e) => setWorkspaceForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Description"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <Button onClick={handleCreateWorkspace} isLoading={creating}>Create Workspace</Button>
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Workspace List</div>
            {loading && <div className="text-[10px] text-gray-500">Loading...</div>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => setSelectedWorkspaceId(ws.id)}
                className={`p-4 rounded-xl border text-left ${
                  String(selectedWorkspaceId) === String(ws.id) ? "border-blue-300 bg-blue-50" : "border-gray-100"
                }`}
              >
                <div className="text-sm font-black text-gray-900">{ws.name}</div>
                <div className="text-[11px] text-gray-500 line-clamp-2">{ws.description || "No description"}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedWorkspace && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Workspace Roles
            </div>
            <span className="text-[10px] font-bold text-gray-500">
              {selectedWorkspace.name}
            </span>
          </div>
          <input
            value={roleForm.name}
            onChange={(e) => setRoleForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Role name"
            className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
          />
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Permission Matrix</div>
            <div className="grid grid-cols-2 gap-2">
              {PERMISSION_KEYS.map((permission) => (
                <label
                  key={permission.key}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-[11px] font-bold text-gray-700 transition-all hover:border-blue-300"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(roleForm.permissions[permission.key])}
                    onChange={() => togglePermission(permission.key)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  {permission.label}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.keys(PERMISSION_TEMPLATES).map((template) => (
                <button
                  key={template}
                  onClick={() => applyTemplate(template)}
                  className="rounded-xl border border-dashed border-gray-200 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-gray-500 transition-all hover:border-blue-300 hover:text-blue-600"
                  type="button"
                >
                  Use {template}
                </button>
              ))}
            </div>
          </div>
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
            <input
              type="checkbox"
              checked={roleForm.is_default}
              onChange={(e) => setRoleForm((p) => ({ ...p, is_default: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300"
            />
            Default role
          </label>
          <div className="flex gap-2">
            <Button onClick={handleSaveRole} isLoading={roleCreating}>
              {selectedRole ? "Update Role" : "Add Role"}
            </Button>
            <Button variant="secondary" size="sm" onClick={resetRoleForm}>
              Reset
            </Button>
          </div>
          <div className="space-y-2">
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => handleSelectRole(r)}
                className={`w-full rounded-xl border px-3 py-3 text-left transition-all ${
                  selectedRole?.id === r.id ? "border-blue-300 bg-blue-50" : "border-gray-100 bg-white"
                }`}
                type="button"
              >
                <div className="text-[11px] font-black text-gray-900">{r.name}</div>
                <div className="text-[10px] text-gray-500">{r.is_default ? "Default" : "Custom"}</div>
              </button>
            ))}
          </div>
        </div>

          <div className="lg:col-span-2 rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Members</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={memberForm.user}
                onChange={(e) => setMemberForm((p) => ({ ...p, user: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              >
                <option value="">Select user</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.email}</option>
                ))}
              </select>
              <input
                value={memberForm.role}
                onChange={(e) => setMemberForm((p) => ({ ...p, role: e.target.value }))}
                placeholder="Role name"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <select
                value={memberForm.custom_role}
                onChange={(e) => setMemberForm((p) => ({ ...p, custom_role: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              >
                <option value="">Custom role (optional)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <Button onClick={handleAddMember} isLoading={memberCreating}>Add Member</Button>

            <div className="divide-y divide-gray-100">
              {members.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-black text-gray-900">{m.user_details?.email || m.user}</div>
                    <div className="text-[10px] text-gray-500">
                      {m.custom_role_name || m.role}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => handleRemoveMember(m.id)}>Remove</Button>
                </div>
              ))}
            </div>

            <div className="pt-6 border-t border-gray-100 space-y-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Invites</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Invite email"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <input
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm((p) => ({ ...p, role: e.target.value }))}
                  placeholder="Role (member)"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <Button onClick={handleCreateInvite} isLoading={inviteCreating}>Send Invite</Button>
              </div>
              {invites.length === 0 && (
                <div className="text-[11px] text-gray-500">No pending invites.</div>
              )}
              <div className="divide-y divide-gray-100">
                {invites.map((invite) => (
                  <div key={invite.id} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-black text-gray-900">{invite.email}</div>
                      <div className="text-[10px] text-gray-500">
                        {invite.role} {invite.accepted_at ? "- accepted" : "- pending"}
                      </div>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => handleDeleteInvite(invite.id)}>Remove</Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
