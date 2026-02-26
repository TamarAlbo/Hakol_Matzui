import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, Trash2, UserCircle, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function ManageUsers() {
  const { isAdmin, isSuperAdmin, orgId } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editMember, setEditMember] = useState(null);
  const [form, setForm] = useState({ full_name: "", email: "", role: "user" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (orgId) loadMembers();
  }, [orgId]);

  async function loadMembers() {
    const m = await base44.entities.OrgMember.filter({ org_id: orgId });
    setMembers(m);
    setLoading(false);
  }

  async function saveUser() {
    if (!form.full_name || !form.email) {
      toast.error("נא למלא שם ומייל");
      return;
    }
    setSaving(true);
    try {
      if (editMember) {
        await base44.entities.OrgMember.update(editMember.id, {
          full_name: form.full_name,
          email: form.email.toLowerCase().trim(),
          role: form.role
        });
        toast.success("המשתמש עודכן");
      } else {
        await base44.entities.OrgMember.create({
          org_id: orgId,
          full_name: form.full_name,
          email: form.email.toLowerCase().trim(),
          role: form.role,
          status: "active"
        });
        try {
          await base44.users.inviteUser(form.email.toLowerCase().trim(), "user");
        } catch (e) { /* user exists */ }
        toast.success("המשתמש נוסף");
      }
      setShowDialog(false);
      setEditMember(null);
      setForm({ full_name: "", email: "", role: "user" });
      loadMembers();
    } catch (e) {
      toast.error("שגיאה בשמירת המשתמש");
    }
    setSaving(false);
  }

  async function deleteMember(id) {
    if (!confirm("למחוק את המשתמש?")) return;
    await base44.entities.OrgMember.delete(id);
    toast.success("המשתמש נמחק");
    loadMembers();
  }

  function openEdit(m) {
    setEditMember(m);
    setForm({ full_name: m.full_name, email: m.email, role: m.role });
    setShowDialog(true);
  }

  if (!isAdmin && !isSuperAdmin) {
    return <div className="text-center py-20 text-slate-500">אין לך הרשאה לדף זה</div>;
  }

  if (!orgId) {
    return <div className="text-center py-20 text-slate-500">יש לשייך את עצמך לארגון קודם</div>;
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">ניהול יוזרים</h1>
          <p className="text-slate-500 text-sm">{members.length} חברים בארגון</p>
        </div>
        <Button onClick={() => { setEditMember(null); setForm({ full_name: "", email: "", role: "user" }); setShowDialog(true); }} className="bg-blue-600 hover:bg-blue-700 gap-2">
          <Plus className="w-4 h-4" />
          הוסף יוזר
        </Button>
      </div>

      <div className="grid gap-3">
        {members.map(m => (
          <Card key={m.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <UserCircle className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-800">{m.full_name}</p>
                    <p className="text-xs text-slate-400" dir="ltr">{m.email}</p>
                  </div>
                  <Badge variant={m.role === "admin" ? "default" : "secondary"} className="text-xs mr-2">
                    {m.role === "admin" ? "אדמין" : "יוזר"}
                  </Badge>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="text-slate-400 hover:text-blue-600" onClick={() => openEdit(m)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="text-slate-400 hover:text-red-600" onClick={() => deleteMember(m.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editMember ? "עריכת יוזר" : "הוספת יוזר חדש"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>שם מלא</Label>
              <Input value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} placeholder="שם מלא" />
            </div>
            <div>
              <Label>מייל</Label>
              <Input value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="email@example.com" type="email" dir="ltr" />
            </div>
            <div>
              <Label>תפקיד</Label>
              <Select value={form.role} onValueChange={v => setForm({...form, role: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">אדמין</SelectItem>
                  <SelectItem value="user">יוזר</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={saveUser} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editMember ? "עדכן" : "הוסף"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}