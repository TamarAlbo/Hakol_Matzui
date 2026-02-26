import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  Megaphone, Plus, Loader2, History, Play, CheckCircle, X, Filter, 
  ChevronDown, Send
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { createPageUrl } from "../utils";

const STATUS_OPTIONS = [
  { value: "pending", label: "לפני יצירת קשר", color: "bg-slate-100 text-slate-600" },
  { value: "unavailable", label: "לא זמין", color: "bg-orange-100 text-orange-700" },
  { value: "callback", label: "לחזור אליו", color: "bg-blue-100 text-blue-700" },
  { value: "not_interested", label: "לא בעניין", color: "bg-red-100 text-red-700" },
  { value: "done", label: "טופל", color: "bg-green-100 text-green-700" },
];

export default function Campaigns() {
  const { user, orgId, isAdmin } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [tags, setTags] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [activeCampaign, setActiveCampaign] = useState(null);
  const [form, setForm] = useState({ name: "", tags_filter: [], user_filter: "" });
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    const filter = { org_id: orgId };
    const [camp, t, c, m] = await Promise.all([
      base44.entities.Campaign.filter(filter, "-created_date"),
      base44.entities.Tag.filter({ org_id: orgId }),
      base44.entities.Contact.filter(isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email }),
      isAdmin ? base44.entities.OrgMember.filter({ org_id: orgId }) : Promise.resolve([])
    ]);
    setCampaigns(camp);
    setTags(t);
    setContacts(c);
    setMembers(m);
    setLoading(false);
  }

  async function createCampaign() {
    if (!form.name) { toast.error("נא למלא שם לקמפיין"); return; }
    setSaving(true);

    let filtered = [...contacts];
    if (form.tags_filter.length > 0) {
      filtered = filtered.filter(c => form.tags_filter.every(tag => (c.tags || []).includes(tag)));
    }
    if (form.user_filter) {
      filtered = filtered.filter(c => c.assigned_to === form.user_filter);
    }

    const contactsStatuses = filtered.map(c => ({
      contact_id: c.id,
      status: "pending"
    }));

    const campaign = await base44.entities.Campaign.create({
      org_id: orgId,
      name: form.name,
      tags_filter: form.tags_filter,
      user_filter: form.user_filter,
      status: "active",
      contacts_statuses: contactsStatuses
    });

    toast.success(`קמפיין "${form.name}" נוצר עם ${filtered.length} אנשי קשר`);
    setShowCreate(false);
    setForm({ name: "", tags_filter: [], user_filter: "" });
    setSaving(false);
    loadData();
    setActiveCampaign(campaign);
  }

  async function updateContactStatus(campaignId, contactId, newStatus) {
    const camp = campaigns.find(c => c.id === campaignId) || activeCampaign;
    if (!camp) return;

    const updatedStatuses = (camp.contacts_statuses || []).map(cs =>
      cs.contact_id === contactId ? { ...cs, status: newStatus } : cs
    );

    await base44.entities.Campaign.update(campaignId, { contacts_statuses: updatedStatuses });
    
    // Update local state
    if (activeCampaign?.id === campaignId) {
      setActiveCampaign({ ...activeCampaign, contacts_statuses: updatedStatuses });
    }
    setCampaigns(prev => prev.map(c => 
      c.id === campaignId ? { ...c, contacts_statuses: updatedStatuses } : c
    ));
  }

  async function completeCampaign() {
    if (!activeCampaign) return;
    await base44.entities.Campaign.update(activeCampaign.id, { status: "completed" });
    toast.success("הקמפיין הושלם!");
    setActiveCampaign(null);
    loadData();
  }

  function toggleTagFilter(tagName) {
    setForm(prev => ({
      ...prev,
      tags_filter: prev.tags_filter.includes(tagName)
        ? prev.tags_filter.filter(t => t !== tagName)
        : [...prev.tags_filter, tagName]
    }));
  }

  function getContact(contactId) {
    return contacts.find(c => c.id === contactId);
  }

  const activeCampaigns = campaigns.filter(c => c.status === "active");
  const completedCampaigns = campaigns.filter(c => c.status === "completed");

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      {/* Main Content */}
      <div className="flex-1">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-800">קמפיינים</h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)} className="gap-1">
              <History className="w-4 h-4" />
              היסטוריה
            </Button>
            <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700 gap-1">
              <Plus className="w-4 h-4" />
              קמפיין חדש
            </Button>
          </div>
        </div>

        {/* Active campaigns */}
        <div className="space-y-3">
          {activeCampaigns.map(camp => {
            const statuses = camp.contacts_statuses || [];
            const doneCount = statuses.filter(s => s.status === "done").length;
            return (
              <Card 
                key={camp.id} 
                className={`border-0 shadow-sm cursor-pointer transition-all ${activeCampaign?.id === camp.id ? "ring-2 ring-blue-500" : ""}`}
                onClick={() => setActiveCampaign(camp)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                        <Megaphone className="w-5 h-5 text-amber-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-800">{camp.name}</h3>
                        <p className="text-xs text-slate-400">
                          {statuses.length} אנשי קשר | {doneCount} טופלו
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-700">פעיל</Badge>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 mt-3">
                    <div 
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{ width: `${statuses.length > 0 ? (doneCount / statuses.length) * 100 : 0}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {activeCampaigns.length === 0 && !showHistory && (
            <div className="text-center py-16 text-slate-400">
              <Megaphone className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>אין קמפיינים פעילים</p>
            </div>
          )}
        </div>

        {/* History */}
        {showHistory && completedCampaigns.length > 0 && (
          <div className="mt-6">
            <h2 className="text-lg font-semibold text-slate-700 mb-3">היסטוריית קמפיינים</h2>
            <div className="space-y-2">
              {completedCampaigns.map(camp => (
                <Card key={camp.id} className="border-0 shadow-sm opacity-70">
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Megaphone className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-medium text-slate-600">{camp.name}</span>
                    </div>
                    <Badge variant="secondary">{(camp.contacts_statuses || []).length} אנשי קשר</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Campaign Side Panel */}
      {activeCampaign && (
        <div className="lg:w-[420px]">
          <Card className="border-0 shadow-sm sticky top-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{activeCampaign.name}</CardTitle>
                <div className="flex gap-1">
                  <Link to={createPageUrl("SearchAndMail")}>
                    <Button variant="outline" size="sm" className="gap-1">
                      <Send className="w-3 h-3" /> דיוור
                    </Button>
                  </Link>
                  <Button variant="ghost" size="icon" onClick={() => setActiveCampaign(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              {/* Status filter */}
              <div className="flex gap-1 flex-wrap mt-2">
                <button 
                  onClick={() => setStatusFilter("all")}
                  className={`px-2 py-1 rounded-lg text-xs font-medium ${statusFilter === "all" ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-600"}`}
                >
                  הכל
                </button>
                {STATUS_OPTIONS.map(opt => (
                  <button 
                    key={opt.value}
                    onClick={() => setStatusFilter(opt.value)}
                    className={`px-2 py-1 rounded-lg text-xs font-medium ${statusFilter === opt.value ? "bg-slate-800 text-white" : opt.color}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-h-[60vh] overflow-y-auto space-y-2">
                {(activeCampaign.contacts_statuses || [])
                  .filter(cs => statusFilter === "all" || cs.status === statusFilter)
                  .map(cs => {
                    const contact = getContact(cs.contact_id);
                    if (!contact) return null;
                    const statusOpt = STATUS_OPTIONS.find(s => s.value === cs.status);
                    return (
                      <div key={cs.contact_id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                        <div>
                          <p className="text-sm font-medium text-slate-800">{contact.full_name}</p>
                          <p className="text-xs text-slate-400" dir="ltr">{contact.phone1}</p>
                        </div>
                        <Select 
                          value={cs.status} 
                          onValueChange={v => updateContactStatus(activeCampaign.id, cs.contact_id, v)}
                        >
                          <SelectTrigger className={`w-36 h-8 text-xs ${statusOpt?.color || ""}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map(opt => (
                              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
              </div>

              <Button onClick={completeCampaign} variant="outline" className="w-full mt-4 gap-2 text-green-600 border-green-200 hover:bg-green-50">
                <CheckCircle className="w-4 h-4" />
                סיים קמפיין
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Campaign Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>קמפיין חדש</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>שם הקמפיין</Label>
              <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="לדוגמא: קמפיין חנוכה" />
            </div>
            <div>
              <Label className="mb-2 block">סינון לפי תגיות (AND)</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <button
                    key={tag.id}
                    onClick={() => toggleTagFilter(tag.name)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      form.tags_filter.includes(tag.name)
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
            {isAdmin && members.length > 0 && (
              <div>
                <Label>סינון לפי יוזר</Label>
                <Select value={form.user_filter} onValueChange={v => setForm({...form, user_filter: v})}>
                  <SelectTrigger><SelectValue placeholder="כל היוזרים" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>כל היוזרים</SelectItem>
                    {members.map(m => (
                      <SelectItem key={m.id} value={m.email}>{m.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={createCampaign} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              צור קמפיין
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}