import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/cars';

export default function FBManager() {
  const [groups, setGroups] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [groupsRes, accountsRes, draftsRes, analyticsRes] = await Promise.all([
        fetch(`${API_BASE}/groups/`),
        fetch(`${API_BASE}/accounts/`),
        fetch(`${API_BASE}/drafts/`),
        fetch(`${API_BASE}/analytics/`),
      ]);

      if (groupsRes.ok) setGroups(await groupsRes.json());
      if (accountsRes.ok) setAccounts(await accountsRes.json());
      if (draftsRes.ok) setDrafts(await draftsRes.json());
      if (analyticsRes.ok) setAnalytics(await analyticsRes.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runHealthCheck = async () => {
    try {
      const res = await fetch(`${API_BASE}/health-check/`, { method: 'POST' });
      if (res.ok) {
        alert('Health check initiated!');
        fetchData();
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const releaseAccounts = async () => {
    try {
      const res = await fetch(`${API_BASE}/accounts/release/`, { method: 'POST' });
      if (res.ok) {
        alert('Accounts released!');
        fetchData();
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading FB Manager...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">FB Group Manager</h1>
          <p className="text-gray-600 mt-2">Manage group posting, account health, and analytics</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <StatCard title="Total Groups" value={groups.length} color="blue" />
          <StatCard title="Active Accounts" value={accounts.filter(a => a.status === 'active').length} color="green" />
          <StatCard title="Pending Drafts" value={drafts.filter(d => d.status === 'scheduled').length} color="yellow" />
          <StatCard title="Today's Posts" value={analytics?.today_posts || 0} color="purple" />
        </div>

        {/* Actions */}
        <div className="bg-white rounded-lg shadow p-4 mb-8">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="flex gap-3 flex-wrap">
            <button onClick={runHealthCheck} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
              🏥 Run Health Check
            </button>
            <button onClick={releaseAccounts} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
              🔓 Release Accounts
            </button>
            <button onClick={() => navigate('/social/posts')} className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700">
              📝 View Posts
            </button>
          </div>
        </div>

        {/* Groups Table */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Groups Performance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Group</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Health</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Posts</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Clicks</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Avg/Post</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {groups.map(group => (
                  <tr key={group.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{group.name}</div>
                      <div className="text-sm text-gray-500">{group.category}</div>
                    </td>
                    <td className="px-4 py-3">
                      <HealthBadge status={group.health_status} score={group.health_score} />
                    </td>
                    <td className="px-4 py-3 text-sm">{group.total_posts}</td>
                    <td className="px-4 py-3 text-sm">{group.total_clicks}</td>
                    <td className="px-4 py-3 text-sm">{group.avg_clicks_per_post?.toFixed(1) || 0}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 text-xs rounded-full ${group.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {group.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Accounts Table */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Account Health</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Account</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Health Score</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Success Rate</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Last Used</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {accounts.map(account => (
                  <tr key={account.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{account.name}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={account.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-gray-200 rounded-full">
                          <div 
                            className={`h-full rounded-full ${account.health_score > 70 ? 'bg-green-500' : account.health_score > 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${account.health_score}%` }}
                          />
                        </div>
                        <span className="text-sm">{account.health_score}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {account.total_posts > 0 ? ((account.total_success / account.total_posts) * 100).toFixed(1) : 0}%
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {account.last_used_at ? new Date(account.last_used_at).toLocaleDateString() : 'Never'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Drafts Table */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">Recent Drafts</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Car</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Group</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Scheduled</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Variant</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {drafts.slice(0, 20).map(draft => (
                  <tr key={draft.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{draft.car_title}</td>
                    <td className="px-4 py-3 text-sm">{draft.group_name}</td>
                    <td className="px-4 py-3">
                      <DraftStatusBadge status={draft.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {draft.scheduled_at ? new Date(draft.scheduled_at).toLocaleString() : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                        {draft.variation_key || 'A'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    purple: 'bg-purple-50 text-purple-700',
  };

  return (
    <div className={`${colors[color]} rounded-lg p-4`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm opacity-80">{title}</div>
    </div>
  );
}

function HealthBadge({ status, score }) {
  const colors = {
    healthy: 'bg-green-100 text-green-800',
    warning: 'bg-yellow-100 text-yellow-800',
    dead: 'bg-red-100 text-red-800',
    blocked: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`px-2 py-1 text-xs rounded-full ${colors[status] || colors.healthy}`}>
        {status}
      </span>
      <span className="text-sm text-gray-500">{score}</span>
    </div>
  );
}

function StatusBadge({ status }) {
  const colors = {
    active: 'bg-green-100 text-green-800',
    banned: 'bg-red-100 text-red-800',
    quarantine: 'bg-yellow-100 text-yellow-800',
    suspended: 'bg-gray-100 text-gray-800',
  };

  return (
    <span className={`px-2 py-1 text-xs rounded-full ${colors[status] || colors.active}`}>
      {status}
    </span>
  );
}

function DraftStatusBadge({ status }) {
  const colors = {
    draft: 'bg-gray-100 text-gray-800',
    scheduled: 'bg-blue-100 text-blue-800',
    assist_ready: 'bg-purple-100 text-purple-800',
    warmup_required: 'bg-orange-100 text-orange-800',
    posted: 'bg-green-100 text-green-800',
    skipped: 'bg-yellow-100 text-yellow-800',
    failed: 'bg-red-100 text-red-800',
    rate_limited: 'bg-red-100 text-red-800',
  };

  return (
    <span className={`px-2 py-1 text-xs rounded-full ${colors[status] || colors.draft}`}>
      {status.replace('_', ' ')}
    </span>
  );
}

