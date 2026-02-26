import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "../auth/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function TaskDialog({ task, activityId, members, open, onClose, onSaved }) {
  const { orgId } = useAuth();
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "new",
    assigned_to: [],
    deadline: "",
    is_meeting: false,
    contact_id: "",
    subtasks: [],
    priority: 0,
  });
  const [saving, setSaving] = useState(false);
  const [newSubtask, setNewSubtask] = useState("");

  useEffect(() => {
    if (task) {
      setForm({
        title: task.title || "",
        description: task.description || "",
        status: task.status || "new",
        assigned_to: task.assigned_to || [],
        deadline: task.deadline || "",
        is_meeting: task.is_meeting || false,
        contact_id: task.contact_id || "",
        subtasks: task.subtasks || [],
        priority: task.priority || 0,
      });
    } else {
      setForm({
        title: "", description: "", status: "new", assigned_to: [],
        deadline: "", is_meeting: false, contact_id: "", subtasks: [], priority: 0,
      });
    }
  }, [task, open]);

  function toggleAssigned(email) {
    const current = form.assigned_to || [];
    if (current.includes(email)) {
      setForm({ ...form, assigned_to: current.filter(e => e !== email) });
    } else {
      setForm({ ...form, assigned_to: [...current, email] });
    }
  }

  function addSubtask() {
    if (!newSubtask.trim()) return;
    setForm({ ...form, subtasks: [...form.subtasks, { title: newSubtask.trim(), done: false }] });
    setNewSubtask("");
  }

  function removeSubtask(idx) {
    setForm({ ...form, subtasks: form.subtasks.filter((_, i) => i !== idx) });
  }

  function toggleSubtask(idx) {
    const subtasks = [...form.subtasks];
    subtasks[idx] = { ...subtasks[idx], done: !subtasks[idx].done };
    setForm({ ...form, subtasks });
  }

  async function save() {
    if (!form.title) { toast.error("נא למלא כותרת"); return; }
    setSaving(true);
    try {
      const data = {
        ...form,
        org_id: orgId,
        activity_id: activityId,
      };
      if (task?.id) {
        await base44.entities.Task.update(task.id, data);
      } else {
        await base44.entities.Task.create(data);
      }
      toast.success("המשימה נשמרה");
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error("שגיאה בשמירה");
    }
    setSaving(false);
  }

  async function deleteTask() {
    if (!task?.id || !confirm("למחוק את המשימה?")) return;
    await base44.entities.Task.delete(task.id);
    toast.success("המשימה נמחקה");
    onSaved?.();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>{task?.id ? "עריכת משימה" : "משימה חדשה"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>כותרת *</Label>
            <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
          </div>
          <div>
            <Label>תיאור</Label>
            <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>סטטוס</Label>
              <Select value={form.status} onValueChange={v => setForm({...form, status: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">חדש</SelectItem>
                  <SelectItem value="in_progress">בטיפול</SelectItem>
                  <SelectItem value="waiting">ממתין לצד ג'</SelectItem>
                  <SelectItem value="urgent">דחוף</SelectItem>
                  <SelectItem value="done">בוצע</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>תאריך יעד</Label>
              <Input type="date" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})} dir="ltr" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox checked={form.is_meeting} onCheckedChange={v => setForm({...form, is_meeting: v})} />
            <Label>זו פגישה (סנכרון עם יומן)</Label>
          </div>

          {/* Assigned users */}
          <div>
            <Label className="mb-2 block">משובצים</Label>
            <div className="flex flex-wrap gap-2">
              {members.map(m => {
                const isSelected = (form.assigned_to || []).includes(m.email);
                return (
                  <button
                    key={m.id}
                    onClick={() => toggleAssigned(m.email)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isSelected
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {m.full_name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <Label className="mb-2 block">תתי-משימות</Label>
            <div className="space-y-1 mb-2">
              {form.subtasks.map((st, i) => (
                <div key={i} className="flex items-center gap-2 bg-slate-50 rounded-lg p-2">
                  <Checkbox checked={st.done} onCheckedChange={() => toggleSubtask(i)} className="h-4 w-4" />
                  <span className={`text-sm flex-1 ${st.done ? "line-through text-slate-400" : ""}`}>{st.title}</span>
                  <button onClick={() => removeSubtask(i)} className="text-red-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input 
                value={newSubtask} 
                onChange={e => setNewSubtask(e.target.value)} 
                placeholder="תת-משימה חדשה..."
                onKeyDown={e => e.key === "Enter" && addSubtask()}
              />
              <Button variant="outline" size="icon" onClick={addSubtask}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter className="flex justify-between">
          <div>
            {task?.id && (
              <Button variant="ghost" className="text-red-500 hover:text-red-700" onClick={deleteTask}>
                <Trash2 className="w-4 h-4 ml-1" />
                מחק
              </Button>
            )}
          </div>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            שמור
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}