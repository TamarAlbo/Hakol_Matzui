import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "../auth/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { X, Save, Loader2, Phone, Mail, MapPin, Tag, FileText, History } from "lucide-react";
import { toast } from "sonner";

export default function ContactDetails({ contact, open, onClose, onSaved }) {
  const { orgId } = useAuth();
  const [form, setForm] = useState({});
  const [tags, setTags] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (contact) {
      setForm({ ...contact });
    }
    loadTags();
  }, [contact]);

  async function loadTags() {
    if (!orgId) return;
    const t = await base44.entities.Tag.filter({ org_id: orgId });
    setTags(t);
  }

  function toggleTag(tagName) {
    const current = form.tags || [];
    if (current.includes(tagName)) {
      setForm({ ...form, tags: current.filter(t => t !== tagName) });
    } else {
      setForm({ ...form, tags: [...current, tagName] });
    }
  }

  async function save() {
    setSaving(true);
    try {
      const data = {
        full_name: form.full_name,
        city: form.city,
        phone1: form.phone1,
        phone2: form.phone2,
        phone3: form.phone3,
        email: form.email,
        skills: form.skills,
        notes: form.notes,
        tags: form.tags || [],
      };
      if (contact?.id) {
        await base44.entities.Contact.update(contact.id, data);
      } else {
        data.org_id = orgId;
        await base44.entities.Contact.create(data);
      }
      toast.success("נשמר בהצלחה");
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error("שגיאה בשמירה");
    }
    setSaving(false);
  }

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>{contact?.id ? "עריכת איש קשר" : "איש קשר חדש"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>שם מלא *</Label>
            <Input value={form.full_name || ""} onChange={e => setForm({...form, full_name: e.target.value})} />
          </div>
          <div>
            <Label>עיר</Label>
            <Input value={form.city || ""} onChange={e => setForm({...form, city: e.target.value})} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>טלפון 1</Label>
              <Input value={form.phone1 || ""} onChange={e => setForm({...form, phone1: e.target.value})} dir="ltr" />
            </div>
            <div>
              <Label>טלפון 2</Label>
              <Input value={form.phone2 || ""} onChange={e => setForm({...form, phone2: e.target.value})} dir="ltr" />
            </div>
            <div>
              <Label>טלפון 3</Label>
              <Input value={form.phone3 || ""} onChange={e => setForm({...form, phone3: e.target.value})} dir="ltr" />
            </div>
          </div>
          <div>
            <Label>מייל</Label>
            <Input value={form.email || ""} onChange={e => setForm({...form, email: e.target.value})} dir="ltr" />
          </div>
          <div>
            <Label>כישורים</Label>
            <Input value={form.skills || ""} onChange={e => setForm({...form, skills: e.target.value})} />
          </div>
          <div>
            <Label>הערות</Label>
            <Textarea value={form.notes || ""} onChange={e => setForm({...form, notes: e.target.value})} rows={3} />
          </div>
          <div>
            <Label>תגיות</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {tags.map(tag => {
                const isSelected = (form.tags || []).includes(tag.name);
                return (
                  <button
                    key={tag.id}
                    onClick={() => toggleTag(tag.name)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isSelected
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                    }`}
                  >
                    {tag.name}
                  </button>
                );
              })}
              {tags.length === 0 && <p className="text-xs text-slate-400">אין תגיות - האדמין צריך להגדיר תגיות</p>}
            </div>
          </div>

          {/* History */}
          {contact?.id && (
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <History className="w-4 h-4 text-slate-400" />
                <Label className="text-sm font-semibold text-slate-600">היסטוריה</Label>
              </div>
              <p className="text-sm text-slate-500">סך תרומות: ₪{form.total_donations || 0}</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            שמור
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}