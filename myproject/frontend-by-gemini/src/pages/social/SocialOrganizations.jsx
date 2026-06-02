import React, { useEffect, useState } from "react";
import socialApi from "../../api/socialApi";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";

export default function SocialOrganizations() {
  const [orgs, setOrgs] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await socialApi.getOrganizations();
      setOrgs(res.data.results || res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createOrg = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await socialApi.createOrganization({ name, description });
      setName("");
      setDescription("");
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Organizations</h1>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
          Multi-tenant organization management
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Organization</CardTitle>
          <CardDescription>Each organization contains isolated workspaces.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createOrg} className="space-y-4">
            <Input label="Organization Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
            <Button type="submit" isLoading={saving}>Create</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organizations</CardTitle>
          <CardDescription>All organizations visible to you.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading && <div className="text-sm text-gray-500">Loading...</div>}
          {!loading && orgs.length === 0 && <div className="text-sm text-gray-500">No organizations yet.</div>}
          {!loading && orgs.length > 0 && (
            <div className="space-y-2">
              {orgs.map((org) => (
                <div key={org.id} className="rounded-xl border border-gray-100 p-3">
                  <div className="text-sm font-black text-gray-900">{org.name}</div>
                  <div className="text-[11px] text-gray-500">{org.description || "No description"}</div>
                  <div className="text-[10px] text-gray-400 mt-1">Owner: {org.owner_email || "N/A"}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
