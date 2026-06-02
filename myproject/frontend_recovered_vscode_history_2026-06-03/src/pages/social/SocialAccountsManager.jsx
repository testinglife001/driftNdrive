import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Settings, 
  ShieldCheck, 
  PlusCircle,
  ExternalLink,
  Facebook,
  Instagram,
  Linkedin,
  Twitter
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import socialApi from '../../api/socialApi';
import SocialAccountCard from '../../components/social/accounts/SocialAccountCard';

export default function SocialAccountsManager() {
  const [accounts, setAccounts] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState([]);
  const [form, setForm] = useState({
    workspace: "",
    platform_id: "",
    username: "",
    user_id: "",
    access_token: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [accountsRes, platformsRes, workspacesRes] = await Promise.all([
        socialApi.getAccounts(),
        socialApi.getPlatforms(),
        socialApi.getWorkspaces(),
      ]);
      setAccounts(accountsRes.data);
      setPlatforms(platformsRes.data);
      setWorkspaces(workspacesRes.data?.results || workspacesRes.data || []);
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async () => {
    if (!form.workspace || !form.platform_id || !form.username || !form.user_id) return;
    await socialApi.createAccount(form);
    setForm({ workspace: "", platform_id: "", username: "", user_id: "", access_token: "" });
    fetchData();
  };

  const handleDisconnect = async (id) => {
    if (window.confirm("Are you sure you want to disconnect this account?")) {
      try {
        // Assume API has a delete/disconnect method
        await socialApi.deleteAccount(id);
        setAccounts(accounts.filter(acc => acc.id !== id));
      } catch (error) {
        console.error("Error disconnecting account:", error);
      }
    }
  };

  const PlatformOption = ({ platform }) => {
    const icons = {
      facebook: <Facebook size={16} className="text-blue-600" />,
      instagram: <Instagram size={16} className="text-pink-500" />,
      linkedin: <Linkedin size={16} className="text-blue-700" />,
      twitter: <Twitter size={16} className="text-gray-900" />,
    };

    return (
      <div className="flex items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/30 transition-all group cursor-pointer">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white rounded-lg shadow-sm border border-gray-50 group-hover:scale-110 transition-transform">
            {icons[platform.code.toLowerCase()] || <PlusCircle size={16} />}
          </div>
          <div>
            <h5 className="text-[11px] font-black text-gray-900 uppercase tracking-tight">{platform.name}</h5>
            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Connect Profile</p>
          </div>
        </div>
        <Plus size={14} className="text-gray-300 group-hover:text-blue-600" />
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tighter uppercase">Social Accounts</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">Connect and manage your social identities</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
           <ShieldCheck size={14} />
           <span className="text-[9px] font-black uppercase tracking-widest">Secure Connection</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Connect Account</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select
                value={form.workspace}
                onChange={(e) => setForm((p) => ({ ...p, workspace: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              >
                <option value="">Workspace</option>
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>{ws.name}</option>
                ))}
              </select>
              <select
                value={form.platform_id}
                onChange={(e) => setForm((p) => ({ ...p, platform_id: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              >
                <option value="">Platform</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>{p.username}</option>
                ))}
              </select>
              <input
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                placeholder="Account username"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                value={form.user_id}
                onChange={(e) => setForm((p) => ({ ...p, user_id: e.target.value }))}
                placeholder="Platform user id"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
            </div>
            <Button onClick={handleCreateAccount}>Add Account</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {loading ? (
              Array(4).fill(0).map((_, i) => (
                <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse"></div>
              ))
            ) : accounts.length > 0 ? (
              accounts.map(account => (
                <SocialAccountCard 
                  key={account.id} 
                  account={account} 
                  onDisconnect={handleDisconnect}
                />
              ))
            ) : (
              <div className="col-span-full py-20 bg-white border border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-center">
                 <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <PlusCircle size={24} className="text-gray-300" />
                 </div>
                 <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">No Accounts Connected</h4>
                 <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1 max-w-[200px]">
                    Choose a platform on the right to start connecting.
                 </p>
              </div>
            )}
          </div>

          <Card className="bg-blue-600 border-none text-white overflow-hidden relative">
             <div className="absolute top-0 right-0 p-8 opacity-10">
                <Settings size={120} />
             </div>
             <CardContent className="p-8 relative z-10">
                <h3 className="text-xl font-black uppercase tracking-tighter">Connection Settings</h3>
                <p className="text-sm font-medium text-blue-100 mt-2 max-w-md opacity-80">
                   Manage global settings for your social connections, including token refresh policies and default posting schedules.
                </p>
                <Button variant="secondary" className="mt-6 bg-white/10 border-white/20 text-white hover:bg-white/20">
                   Account Settings
                </Button>
             </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
           <Card>
              <CardHeader>
                 <CardTitle>Available Platforms</CardTitle>
                 <CardDescription>Select a service to connect</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                 {platforms.length > 0 ? (
                   platforms.map(platform => (
                     <PlatformOption key={platform.id} platform={platform} />
                   ))
                 ) : (
                    <div className="p-4 text-center">
                       <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">No platforms found</p>
                    </div>
                 )}
                 
                 <div className="mt-6 pt-6 border-t border-gray-50">
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-gray-50 text-[10px] font-bold text-gray-500">
                       <ShieldCheck size={14} className="text-blue-600" />
                       Using OAuth 2.0 Secure Protocols
                    </div>
                 </div>
              </CardContent>
           </Card>

           <Card className="bg-gray-900 text-white">
              <CardContent className="p-6">
                 <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-500 mb-4">Help & Support</h4>
                 <ul className="space-y-4">
                    <li className="flex items-center justify-between group cursor-pointer">
                       <span className="text-[11px] font-bold text-gray-300 group-hover:text-white transition-colors">How to connect Instagram?</span>
                       <ExternalLink size={12} className="text-gray-600" />
                    </li>
                    <li className="flex items-center justify-between group cursor-pointer">
                       <span className="text-[11px] font-bold text-gray-300 group-hover:text-white transition-colors">Troubleshooting Facebook</span>
                       <ExternalLink size={12} className="text-gray-600" />
                    </li>
                    <li className="flex items-center justify-between group cursor-pointer">
                       <span className="text-[11px] font-bold text-gray-300 group-hover:text-white transition-colors">Safety and Privacy Guide</span>
                       <ExternalLink size={12} className="text-gray-600" />
                    </li>
                 </ul>
              </CardContent>
           </Card>
        </div>
      </div>
    </div>
  );
}
