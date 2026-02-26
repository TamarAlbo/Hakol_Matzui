import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  Plus, Loader2, ClipboardList, Trash2, Edit, ChevronDown, LayoutGrid
} from "lucide-react";
import { toast } from "sonner";
import TaskCard from "../components/activities/TaskCard";
import TaskDialog from "../components/activities/TaskDialog";

export default function Activities() {
  const { user, orgId, isAdmin } = useAuth();
  const [activities, setActivities] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateActivity, setShowCreateActivity] = useState(false);
  const [activityForm, setActivityForm] = useState({ title: "", description: "", type: "manual", scope: "public", lead_user: "" });
  const [saving, setSaving] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState(null);
  const [viewMode, setViewMode] = useState("kanban"); // kanban | list

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    const [a, t, m] = await Promise.all([
      base44.entities.Activity.filter(
        isAdmin 
          ? { org_id: orgId } 
          : { org_id: orgId },
        "-created_date"
      ),
      base44.entities.Task.filter(
        isAdmin
          ? { org_id: orgId }
          : { org_id: orgId },
        "-created_date"
      ),
      base44.entities.OrgMember.filter({ org_id: orgId })
    ]);

    // Filter activities: public ones + private ones owned by this user
    const filtered = a.filter(act => 
      act.scope === "public" || act.created_by === user.email || act.lead_user === user.email
    );

    setActivities(filtered);
    setTasks(t);
    setMembers(m);
    setLoading(false);
  }

  async function createActivity() {
    if (!activityForm.title) { toast.error("נא למלא כותרת"); return; }
    setSaving(true);
    await base44.entities.Activity.create({
      ...activityForm,
      org_id: orgId,
      status: "active",
    });
    toast.success("הפעילות נוצרה");
    setShowCreateActivity(false);
    setActivityForm({ title: "", description: "", type: "manual", scope: "public", lead_user: "" });
    setSaving(false);
    loadData();
  }

  async function deleteActivity(id) {
    if (!confirm("למחוק את הפעילות? כל המשימות שלה יימחקו.")) return;
    const actTasks = tasks.filter(t => t.activity_id === id);
    for (const t of actTasks) {
      await base44.entities.Task.delete(t.id);
    }
    await base44.entities.Activity.delete(id);
    toast.success("הפעילות נמחקה");
    loadData();
  }

  async function updateTaskStatus(taskId, newStatus) {
    await base44.entities.Task.update(taskId, { status: newStatus });
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
  }

  function getActivityTasks(activityId) {
    return tasks.filter(t => t.activity_id === activityId);
  }

  const activeActivities = activities.filter(a => a.status === "active");

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">פעילויות ומשימות</h1>
          <p className="text-slate-500 text-sm">{activeActivities.length} פעילויות פעילות</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setViewMode(v => v === "kanban" ? "list" : "kanban")}>
            <LayoutGrid className="w-4 h-4 ml-1" />
            {viewMode === "kanban" ? "רשימה" : "לוח"}
          </Button>
          <Button size="sm" onClick={() => setShowCreateActivity(true)} className="bg-blue-600 hover:bg-blue-700 gap-1">
            <Plus className="w-4 h-4" />
            פעילות חדשה
          </Button>
        </div>
      </div>

      {/* Kanban View */}
      {viewMode === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {activeActivities.map(activity => {
            const actTasks = getActivityTasks(activity.id);
            const typeLabels = { manual: "ידנית", automatic: "אוטומטית", event: "אירוע" };
            return (
              <div key={activity.id} className="min-w-[300px] max-w-[340px] flex-shrink-0">
                <Card className="border-0 shadow-sm h-full">
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-800 truncate">{activity.title}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-[10px]">
                            {typeLabels[activity.type]}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {activity.scope === "public" ? "כללי" : "פרטי"}
                          </Badge>
                          <span className="text-[10px] text-slate-400">{actTasks.length} משימות</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button 
                          variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-red-600"
                          onClick={() => deleteActivity(activity.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-3 pt-1 space-y-2">
                    {actTasks.map(task => (
                      <TaskCard 
                        key={task.id} 
                        task={task}
                        members={members}
                        onStatusChange={updateTaskStatus}
                        onClick={(t) => { setEditTask(t); setSelectedActivityId(activity.id); setShowTaskDialog(true); }}
                      />
                    ))}
                    <Button 
                      variant="ghost" size="sm" className="w-full text-slate-400 hover:text-blue-600 border border-dashed border-slate-200"
                      onClick={() => { setEditTask(null); setSelectedActivityId(activity.id); setShowTaskDialog(true); }}
                    >
                      <Plus className="w-3 h-3 ml-1" />
                      הוסף משימה
                    </Button>
                  </CardContent>
                </Card>
              </div>
            );
          })}
          {activeActivities.length === 0 && (
            <div className="w-full text-center py-16 text-slate-400">
              <ClipboardList className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>אין פעילויות. צור פעילות חדשה כדי להתחיל.</p>
            </div>
          )}
        </div>
      ) : (
        /* List View - all tasks from all activities */
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="space-y-2">
              {tasks.filter(t => t.status !== "done").sort((a, b) => {
                const urgency = { urgent: 0, in_progress: 1, new: 2, waiting: 3 };
                return (urgency[a.status] || 4) - (urgency[b.status] || 4);
              }).map(task => {
                const activity = activities.find(a => a.id === task.activity_id);
                return (
                  <div key={task.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                    onClick={() => { setEditTask(task); setSelectedActivityId(task.activity_id); setShowTaskDialog(true); }}
                  >
                    <TaskCard 
                      task={task}
                      members={members}
                      onStatusChange={updateTaskStatus}
                    />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Activity Dialog */}
      <Dialog open={showCreateActivity} onOpenChange={setShowCreateActivity}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>פעילות חדשה</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>כותרת *</Label>
              <Input value={activityForm.title} onChange={e => setActivityForm({...activityForm, title: e.target.value})} />
            </div>
            <div>
              <Label>תיאור</Label>
              <Textarea value={activityForm.description} onChange={e => setActivityForm({...activityForm, description: e.target.value})} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>סוג</Label>
                <Select value={activityForm.type} onValueChange={v => setActivityForm({...activityForm, type: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">ידנית</SelectItem>
                    <SelectItem value="automatic">אוטומטית</SelectItem>
                    <SelectItem value="event">אירוע</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>נגישות</Label>
                <Select value={activityForm.scope} onValueChange={v => setActivityForm({...activityForm, scope: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">כללית (כולם)</SelectItem>
                    <SelectItem value="private">פרטית</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {isAdmin && members.length > 0 && (
              <div>
                <Label>יוזר מוביל</Label>
                <Select value={activityForm.lead_user} onValueChange={v => setActivityForm({...activityForm, lead_user: v})}>
                  <SelectTrigger><SelectValue placeholder="בחר יוזר" /></SelectTrigger>
                  <SelectContent>
                    {members.map(m => (
                      <SelectItem key={m.id} value={m.email}>{m.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={createActivity} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              צור פעילות
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Dialog */}
      <TaskDialog 
        task={editTask}
        activityId={selectedActivityId}
        members={members}
        open={showTaskDialog}
        onClose={() => { setShowTaskDialog(false); setEditTask(null); }}
        onSaved={loadData}
      />
    </div>
  );
}