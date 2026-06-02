import React, { useState, useEffect } from 'react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/ui/Button';
import { Plus, Search, Filter } from 'lucide-react';
import socialApi from '../../api/socialApi';
import CampaignCard from '../../components/social/campaigns/CampaignCard';
import CampaignForm from '../../components/social/campaigns/CampaignForm';
import Modal from '../../components/ui/Modal';
import { Loader } from '../../components/ui/Loader';
import { toast } from 'react-hot-toast';

export default function CampaignManager() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [budget, setBudget] = useState(null);
  const [budgetForm, setBudgetForm] = useState({ allocated: "", spent: "", currency: "BDT" });
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  useEffect(() => {
    if (selectedCampaignId) {
      loadBudget(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      const res = await socialApi.getCampaigns();
      const list = res.data.results || res.data || [];
      setCampaigns(list);
      if (!selectedCampaignId && list.length) {
        setSelectedCampaignId(list[0].id);
      }
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      toast.error("Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  };

  const loadBudget = async (campaignId) => {
    if (!campaignId) return;
    setBudgetLoading(true);
    try {
      const res = await socialApi.getCampaignBudgets({ campaign: campaignId });
      const list = res.data?.results || res.data || [];
      const item = Array.isArray(list) ? list[0] : list;
      setBudget(item || null);
      if (item) {
        setBudgetForm({
          allocated: item.allocated ?? "",
          spent: item.spent ?? "",
          currency: item.currency || "BDT",
        });
      } else {
        setBudgetForm({ allocated: "", spent: "", currency: "BDT" });
      }
    } catch (error) {
      console.error("Error fetching budget:", error);
    } finally {
      setBudgetLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingCampaign(null);
    setIsModalOpen(true);
  };

  const handleEdit = (campaign) => {
    setEditingCampaign(campaign);
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this campaign?")) {
      try {
        await socialApi.deleteCampaign(id);
        setCampaigns(campaigns.filter(c => c.id !== id));
        toast.success("Campaign deleted");
      } catch (error) {
        toast.error("Failed to delete campaign");
      }
    }
  };

  const handleSubmit = async (data) => {
    try {
      setSubmitting(true);
      if (data.workspace) {
        const credsRes = await socialApi.getWorkspaceCredentials({ workspace: data.workspace });
        const creds = (credsRes.data.results || credsRes.data || [])[0];
        if (creds?.default_time_slots?.length) {
          const invalid = (data.time_slots || []).filter((s) => !creds.default_time_slots.includes(s));
          if (invalid.length) {
            toast.error(`Campaign slots must be within workspace slots. Invalid: ${invalid.join(", ")}`);
            setSubmitting(false);
            return;
          }
        }
      }
      const payload = {
        ...data,
        time_slots: Array.isArray(data.time_slots)
          ? data.time_slots
          : String(data.time_slots || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
        platform_time_slots: data.platform_time_slots || {},
      };
      if (editingCampaign) {
        await socialApi.updateCampaign(editingCampaign.id, payload);
        toast.success("Campaign updated");
      } else {
        await socialApi.createCampaign(payload);
        toast.success("Campaign created");
      }
      setIsModalOpen(false);
      fetchCampaigns();
    } catch (error) {
      toast.error("Error saving campaign");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBudgetSave = async () => {
    if (!selectedCampaignId) return;
    setBudgetSaving(true);
    try {
      const payload = {
        campaign: selectedCampaignId,
        allocated: budgetForm.allocated || 0,
        spent: budgetForm.spent || 0,
        currency: budgetForm.currency || "BDT",
      };
      if (budget?.id) {
        await socialApi.updateCampaignBudget(budget.id, payload);
      } else {
        await socialApi.createCampaignBudget(payload);
      }
      toast.success("Budget saved");
      loadBudget(selectedCampaignId);
    } catch (error) {
      toast.error("Failed to save budget");
    } finally {
      setBudgetSaving(false);
    }
  };

  return (
    <PageContainer 
      title="Campaign Manager" 
      subtitle="Organize and track your social marketing efforts"
      actions={
        <Button onClick={handleCreate} className="gap-2" data-tour="social-campaigns">
          <Plus size={16} />
          New Campaign
        </Button>
      }
    >
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input 
            type="text" 
            placeholder="Search campaigns..." 
            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <Button variant="secondary" className="gap-2">
           <Filter size={16} />
           Filters
        </Button>
      </div>

      {loading ? (
        <div className="py-20">
          <Loader size="lg" />
        </div>
      ) : campaigns.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map(campaign => (
            <CampaignCard 
              key={campaign.id} 
              campaign={campaign} 
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center bg-white border border-dashed border-gray-200 rounded-3xl">
          <p className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">No campaigns found</p>
          <Button variant="secondary" className="mt-4" onClick={handleCreate}>Create your first campaign</Button>
        </div>
      )}

      {campaigns.length > 0 && (
        <div className="mt-10 bg-white border border-gray-100 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Campaign Budget</div>
            <select
              value={selectedCampaignId}
              onChange={(e) => {
                setSelectedCampaignId(e.target.value);
                loadBudget(e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          {budgetLoading ? (
            <div className="text-sm text-gray-500">Loading budget...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                value={budgetForm.allocated}
                onChange={(e) => setBudgetForm((p) => ({ ...p, allocated: e.target.value }))}
                placeholder="Allocated"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                value={budgetForm.spent}
                onChange={(e) => setBudgetForm((p) => ({ ...p, spent: e.target.value }))}
                placeholder="Spent"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <input
                value={budgetForm.currency}
                onChange={(e) => setBudgetForm((p) => ({ ...p, currency: e.target.value }))}
                placeholder="Currency"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
              />
              <Button onClick={handleBudgetSave} isLoading={budgetSaving}>
                Save Budget
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title={editingCampaign ? "Edit Campaign" : "New Campaign"}
      >
        <CampaignForm 
          initialData={editingCampaign} 
          onSubmit={handleSubmit} 
          onCancel={() => setIsModalOpen(false)}
          loading={submitting}
        />
      </Modal>
    </PageContainer>
  );
}
