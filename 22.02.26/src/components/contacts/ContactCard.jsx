import React from "react";
import { Phone, Mail, MapPin, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

export default function ContactCard({ contact, selected, onSelect, onClick }) {
  return (
    <div 
      className="bg-white rounded-xl border border-slate-100 p-4 hover:shadow-md transition-all cursor-pointer relative"
      onClick={() => onClick?.(contact)}
    >
      <div className="absolute top-3 left-3" onClick={e => e.stopPropagation()}>
        <Checkbox checked={selected} onCheckedChange={() => onSelect(contact.id)} />
      </div>
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0">
          {contact.full_name?.[0] || "?"}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800 truncate">{contact.full_name}</h3>
          {contact.city && (
            <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
              <MapPin className="w-3 h-3" /> {contact.city}
            </div>
          )}
          <div className="flex flex-wrap gap-1 mt-2">
            {contact.phone1 && (
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Phone className="w-3 h-3" /> {contact.phone1}
              </span>
            )}
            {contact.email && (
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Mail className="w-3 h-3" /> {contact.email}
              </span>
            )}
          </div>
          {contact.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {contact.tags.map((tag, i) => (
                <Badge key={i} variant="secondary" className="text-[10px] bg-blue-50 text-blue-700 border-blue-100">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}