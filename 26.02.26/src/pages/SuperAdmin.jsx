import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Building2, Plus, Users, Loader2, Trash2, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function SuperAdmin() {
  const { isSuperAdmin } = useAuth();
  const [orgs, setOrgs] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [form, setForm] = useState({ orgName: "", adminName: "", adminEmail: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    const [o, m] = await Promise.all([
      base44.entities.Organization.list("-created_date"),
      base44.entities.OrgMember.list("-created_date")
    ]);
    setOrgs(o);
    setMembers(m);
    setLoading(false);
  }

  async function createOrg() {
    if (!form.orgName || !form.adminName || !form.adminEmail) {
      toast.error("נא למלא את כל השדות");
      return;
    }
    setSaving(true);
    try {
      const org = await base44.entities.Organization.create({ name: form.orgName, status: "active" });
      await base44.entities.OrgMember.create({
        org_id: org.id,
        email: form.adminEmail.toLowerCase().trim(),
        full_name: form.adminName,
        role: "admin",
        status: "active"
      });
      // Invite the user to the app
      try {
        await base44.users.inviteUser(form.adminEmail.toLowerCase().trim(), "user");
      } catch (e) {
        // User might already exist
      }
      toast.success("הארגון נוצר בהצלחה!");
      setShowDialog(false);
      setForm({ orgName: "", adminName: "", adminEmail: "" });
      loadData();
    } catch (e) {
      toast.error("שגיאה ביצירת הארגון");
    }
    setSaving(false);
  }

  async function deleteOrg(orgId) {
    if (!confirm("למחוק את הארגון? כל הנתונים יימחקו.")) return;
    const orgMembers = members.filter(m => m.org_id === orgId);
    for (const m of orgMembers) {
      await base44.entities.OrgMember.delete(m.id);
    }
    await base44.entities.Organization.delete(orgId);
    toast.success("הארגון נמחק");
    loadData();
  }

  if (!isSuperAdmin) {
    return <div className="text-center py-20 text-slate-500">אין לך הרשאה לדף זה</div>;
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">ניהול ארגונים</h1>
          <p className="text-slate-500 text-sm">סופר אדמין - ניהול כלל הארגונים במערכת</p>
        </div>
        <Button onClick={() => setShowDialog(true)} className="bg-blue-600 hover:bg-blue-700 gap-2">
          <Plus className="w-4 h-4" />
          ארגון חדש
        </Button>
      </div>

      <div className="grid gap-4">
        {orgs.map(org => {
          const orgMembers = members.filter(m => m.org_id === org.id);
          const admins = orgMembers.filter(m => m.role === "admin");
          return (
            <Card key={org.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                      <Building2 className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-slate-800">{org.name}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-1 text-sm text-slate-500">
                          <Users className="w-3.5 h-3.5" />
                          {orgMembers.length} חברים
                        </div>
                        <Badge variant={org.status === "active" ? "default" : "secondary"} className="text-xs">
                          {org.status === "active" ? "פעיל" : "לא פעיל"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        אדמינים: {admins.map(a => a.full_name).join(", ") || "—"}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="text-red-400 hover:text-red-600" onClick={() => deleteOrg(org.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {orgs.length === 0 && (
          <div className="text-center py-16 text-slate-400">
            <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
            <p>אין ארגונים עדיין. צור את הארגון הראשון.</p>
          </div>
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>יצירת ארגון חדש</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>שם הארגון</Label>
              <Input value={form.orgName} onChange={e => setForm({...form, orgName: e.target.value})} placeholder="לדוגמא: עמותת חסד" />
            </div>
            <div>
              <Label>שם האדמין</Label>
              <Input value={form.adminName} onChange={e => setForm({...form, adminName: e.target.value})} placeholder="שם מלא" />
            </div>
            <div>
              <Label>מייל האדמין</Label>
              <Input value={form.adminEmail} onChange={e => setForm({...form, adminEmail: e.target.value})} placeholder="admin@org.com" type="email" dir="ltr" />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={createOrg} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              צור ארגון
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}