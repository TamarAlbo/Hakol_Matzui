import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Users, ClipboardList, Megaphone, Building2, CheckCircle2, AlertTriangle, Clock, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";

function StatCard({ icon: Icon, label, value, color, bgColor }) {
  return (
    <Card className="relative overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
      <div className={`absolute top-0 left-0 w-24 h-24 -translate-x-6 -translate-y-6 ${bgColor} rounded-full opacity-20`} />
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 mb-1">{label}</p>
            <p className="text-3xl font-bold text-slate-800">{value}</p>
          </div>
          <div className={`w-12 h-12 ${bgColor} bg-opacity-20 rounded-xl flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${color}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user, isSuperAdmin, isAdmin, orgId, organization } = useAuth();
  const [stats, setStats] = useState({ contacts: 0, activities: 0, campaigns: 0, orgs: 0, tasks: 0, urgentTasks: 0 });
  const [recentTasks, setRecentTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, [orgId]);

  async function loadStats() {
    try {
      const promises = [];

      if (isSuperAdmin && !orgId) {
        promises.push(base44.entities.Contact.list("-created_date", 1));
        promises.push(base44.entities.Activity.list("-created_date", 1));
        promises.push(base44.entities.Campaign.list("-created_date", 1));
        promises.push(base44.entities.Organization.list("-created_date", 0));
      } else if (orgId) {
        promises.push(base44.entities.Contact.filter(isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email }));
        promises.push(base44.entities.Activity.filter({ org_id: orgId }));
        promises.push(base44.entities.Campaign.filter({ org_id: orgId }));
        promises.push(Promise.resolve([]));
      }

      promises.push(
        orgId
          ? base44.entities.Task.filter(
              isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: [user.email] },
              "-created_date", 10
            )
          : base44.entities.Task.list("-created_date", 10)
      );

      const results = await Promise.all(promises);

      const contacts = results[0] || [];
      const activities = results[1] || [];
      const campaigns = results[2] || [];
      const orgs = results[3] || [];
      const tasks = results[4] || [];

      const urgentTasks = tasks.filter(t => t.status === "urgent").length;

      setStats({
        contacts: contacts.length,
        activities: activities.filter(a => a.status === "active").length,
        campaigns: campaigns.filter(c => c.status === "active").length,
        orgs: orgs.length,
        tasks: tasks.filter(t => t.status !== "done").length,
        urgentTasks
      });
      setRecentTasks(tasks.slice(0, 5));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }

  const statusColors = {
    new: "bg-slate-100 text-slate-600",
    in_progress: "bg-blue-100 text-blue-700",
    waiting: "bg-orange-100 text-orange-700",
    urgent: "bg-red-100 text-red-700",
    done: "bg-green-100 text-green-700"
  };
  const statusLabels = {
    new: "חדש",
    in_progress: "בטיפול",
    waiting: "ממתין",
    urgent: "דחוף",
    done: "בוצע"
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800">
          שלום, {user?.full_name || "משתמש"} 👋
        </h1>
        <p className="text-slate-500 mt-1">
          {organization ? `ארגון: ${organization.name}` : isSuperAdmin ? "סופר אדמין - צפייה כללית" : ""}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard icon={Users} label="אנשי קשר" value={stats.contacts} color="text-blue-600" bgColor="bg-blue-100" />
        <StatCard icon={ClipboardList} label="פעילויות פעילות" value={stats.activities} color="text-purple-600" bgColor="bg-purple-100" />
        <StatCard icon={Megaphone} label="קמפיינים פעילים" value={stats.campaigns} color="text-amber-600" bgColor="bg-amber-100" />
        {isSuperAdmin ? (
          <StatCard icon={Building2} label="ארגונים" value={stats.orgs} color="text-emerald-600" bgColor="bg-emerald-100" />
        ) : (
          <StatCard icon={AlertTriangle} label="משימות דחופות" value={stats.urgentTasks} color="text-red-600" bgColor="bg-red-100" />
        )}
      </div>

      {/* Recent Tasks */}
      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-400" />
            משימות אחרונות
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentTasks.length === 0 ? (
            <p className="text-slate-400 text-center py-8">אין משימות להצגה</p>
          ) : (
            <div className="space-y-3">
              {recentTasks.map(task => (
                <div key={task.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${statusColors[task.status]}`}>
                      {statusLabels[task.status]}
                    </span>
                    <span className="text-sm font-medium text-slate-700">{task.title}</span>
                  </div>
                  {task.deadline && (
                    <span className="text-xs text-slate-400">{format(new Date(task.deadline), "dd/MM/yyyy")}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Coming soon placeholders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        {[
          { title: "הכנסות / הוצאות", desc: "יקושר למערכת חיצונית" },
          { title: "שמירה על קשר", desc: "יקושר למערכת חיצונית" },
          { title: "תוכן והפצה", desc: "יקושר למערכת חיצונית" },
        ].map((item, i) => (
          <Card key={i} className="border-0 shadow-sm bg-gradient-to-br from-slate-50 to-white">
            <CardContent className="p-5 text-center">
              <div className="w-10 h-10 bg-yellow-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Megaphone className="w-5 h-5 text-yellow-600" />
              </div>
              <p className="font-semibold text-slate-700">{item.title}</p>
              <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
              <span className="inline-block mt-2 text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-bold">
                בקרוב
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}