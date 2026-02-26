import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, User, Link as LinkIcon, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";

const STATUS_CONFIG = {
  new: { label: "חדש", color: "bg-slate-100 text-slate-600 border-slate-200" },
  in_progress: { label: "בטיפול", color: "bg-blue-100 text-blue-700 border-blue-200" },
  waiting: { label: "ממתין לצד ג'", color: "bg-orange-100 text-orange-700 border-orange-200" },
  urgent: { label: "דחוף!", color: "bg-red-100 text-red-700 border-red-200" },
  done: { label: "בוצע", color: "bg-green-100 text-green-700 border-green-200" },
};

export default function TaskCard({ task, members, onStatusChange, onClick }) {
  const [showSubtasks, setShowSubtasks] = useState(false);
  const status = STATUS_CONFIG[task.status] || STATUS_CONFIG.new;
  const assignedMembers = members.filter(m => (task.assigned_to || []).includes(m.email));
  const completedSubtasks = (task.subtasks || []).filter(s => s.done).length;

  return (
    <div 
      className={`bg-white rounded-xl border-r-4 p-3 hover:shadow-md transition-all cursor-pointer ${
        task.status === "urgent" ? "border-r-red-500" :
        task.status === "done" ? "border-r-green-500" :
        task.status === "in_progress" ? "border-r-blue-500" :
        task.status === "waiting" ? "border-r-orange-500" :
        "border-r-slate-300"
      } border border-slate-100`}
      onClick={() => onClick?.(task)}
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className={`text-sm font-medium ${task.status === "done" ? "line-through text-slate-400" : "text-slate-800"}`}>
          {task.title}
        </h4>
        <div onClick={e => e.stopPropagation()}>
          <Select value={task.status} onValueChange={v => onStatusChange(task.id, v)}>
            <SelectTrigger className={`h-7 text-[10px] w-28 ${status.color} border`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {task.description && (
        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{task.description}</p>
      )}

      <div className="flex items-center gap-2 mt-2 flex-wrap">
        {task.deadline && (
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {format(new Date(task.deadline), "dd/MM")}
          </span>
        )}
        {task.is_meeting && (
          <Badge variant="secondary" className="text-[10px] bg-purple-50 text-purple-600">פגישה</Badge>
        )}
        {task.contact_id && (
          <Badge variant="secondary" className="text-[10px] bg-blue-50 text-blue-600">
            <LinkIcon className="w-2.5 h-2.5 ml-0.5" />
            איש קשר
          </Badge>
        )}
      </div>

      {/* Assigned members */}
      {assignedMembers.length > 0 && (
        <div className="flex items-center gap-1 mt-2">
          {assignedMembers.map((m, i) => (
            <div 
              key={i} 
              className="w-6 h-6 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center text-white text-[9px] font-bold -mr-1 border border-white"
              title={m.full_name}
            >
              {m.full_name?.[0]}
            </div>
          ))}
        </div>
      )}

      {/* Subtasks */}
      {(task.subtasks || []).length > 0 && (
        <div className="mt-2" onClick={e => e.stopPropagation()}>
          <button 
            className="text-[10px] text-slate-400 flex items-center gap-1"
            onClick={() => setShowSubtasks(!showSubtasks)}
          >
            {showSubtasks ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {completedSubtasks}/{task.subtasks.length} תתי-משימות
          </button>
          {showSubtasks && (
            <div className="space-y-1 mt-1">
              {task.subtasks.map((st, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <Checkbox checked={st.done} className="h-3 w-3" disabled />
                  <span className={st.done ? "line-through text-slate-400" : "text-slate-600"}>
                    {st.title}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}