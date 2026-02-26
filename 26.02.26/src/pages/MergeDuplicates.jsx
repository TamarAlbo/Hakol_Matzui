import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2, Merge, CheckCircle, Phone, AlertTriangle } from "lucide-react";
import { getAllPhones } from "../components/contacts/PhoneNormalizer";
import { toast } from "sonner";

export default function MergeDuplicates() {
  const { user, orgId, isAdmin } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [duplicates, setDuplicates] = useState([]); // Array of groups
  const [loading, setLoading] = useState(true);
  const [merging, setMerging] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    const filter = isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email };
    const [c, m] = await Promise.all([
      base44.entities.Contact.filter(filter),
      isAdmin ? base44.entities.OrgMember.filter({ org_id: orgId }) : Promise.resolve([])
    ]);
    setContacts(c);
    setMembers(m);
    findDuplicates(c);
    setLoading(false);
  }

  function findDuplicates(contacts) {
    const phoneMap = {};
    contacts.forEach(c => {
      const phones = getAllPhones(c);
      phones.forEach(phone => {
        if (!phone) return;
        if (!phoneMap[phone]) phoneMap[phone] = [];
        phoneMap[phone].push(c);
      });
    });

    const groups = [];
    const seen = new Set();
    Object.entries(phoneMap).forEach(([phone, group]) => {
      if (group.length > 1) {
        const key = group.map(c => c.id).sort().join(",");
        if (!seen.has(key)) {
          seen.add(key);
          groups.push({ phone, contacts: group });
        }
      }
    });

    setDuplicates(groups);
  }

  async function mergeGroup(group, keepAssignedTo) {
    setMerging(true);
    const primary = group.contacts[0];
    const others = group.contacts.slice(1);

    // Merge all data
    const mergedTags = [...new Set(group.contacts.flatMap(c => c.tags || []))];
    const mergedNotes = group.contacts.map(c => c.notes).filter(Boolean).join("\n---\n");
    const mergedNames = group.contacts.map(c => c.full_name).filter(Boolean);
    const allPhones = [...new Set(group.contacts.flatMap(c => [c.phone1, c.phone2, c.phone3].filter(Boolean)))];
    
    const mergedData = {
      full_name: mergedNames[0] || primary.full_name,
      city: group.contacts.find(c => c.city)?.city || "",
      phone1: allPhones[0] || "",
      phone2: allPhones[1] || "",
      phone3: allPhones[2] || "",
      email: group.contacts.find(c => c.email)?.email || "",
      skills: group.contacts.map(c => c.skills).filter(Boolean).join(", "),
      notes: mergedNotes,
      tags: mergedTags,
      assigned_to: keepAssignedTo || primary.assigned_to,
      total_donations: group.contacts.reduce((sum, c) => sum + (c.total_donations || 0), 0),
    };

    await base44.entities.Contact.update(primary.id, mergedData);
    
    // Delete others
    for (const other of others) {
      await base44.entities.Contact.delete(other.id);
    }

    toast.success("אנשי הקשר מוזגו בהצלחה");
    setMerging(false);
    loadData();
  }

  async function mergeAll() {
    if (!confirm(`למזג ${duplicates.length} קבוצות כפולות? הנתונים ישמרו על הרשומה הראשונה.`)) return;
    setMerging(true);
    for (const group of duplicates) {
      const primary = group.contacts[0];
      const others = group.contacts.slice(1);
      const mergedTags = [...new Set(group.contacts.flatMap(c => c.tags || []))];
      const allPhones = [...new Set(group.contacts.flatMap(c => [c.phone1, c.phone2, c.phone3].filter(Boolean)))];
      
      await base44.entities.Contact.update(primary.id, {
        tags: mergedTags,
        phone1: allPhones[0] || "",
        phone2: allPhones[1] || "",
        phone3: allPhones[2] || "",
        notes: group.contacts.map(c => c.notes).filter(Boolean).join("\n---\n"),
        total_donations: group.contacts.reduce((sum, c) => sum + (c.total_donations || 0), 0),
      });
      
      for (const other of others) {
        await base44.entities.Contact.delete(other.id);
      }
    }
    toast.success("כל הכפילויות מוזגו!");
    setMerging(false);
    loadData();
  }

  function toggleSelect(idx) {
    const s = new Set(selected);
    if (s.has(idx)) s.delete(idx); else s.add(idx);
    setSelected(s);
  }

  async function mergeSelected() {
    if (selected.size === 0) { toast.error("בחר קבוצות למיזוג"); return; }
    setMerging(true);
    const selectedGroups = duplicates.filter((_, i) => selected.has(i));
    for (const group of selectedGroups) {
      await mergeGroup(group);
    }
    setSelected(new Set());
    setMerging(false);
    loadData();
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">מיזוג כפילויות</h1>
          <p className="text-slate-500 text-sm">
            {duplicates.length} קבוצות כפולות נמצאו (לפי מספרי טלפון)
          </p>
        </div>
        <div className="flex gap-2">
          {selected.size > 0 && (
            <Button variant="outline" size="sm" onClick={mergeSelected} disabled={merging} className="gap-1">
              <Merge className="w-4 h-4" />
              מזג נבחרים ({selected.size})
            </Button>
          )}
          {duplicates.length > 0 && (
            <Button size="sm" onClick={mergeAll} disabled={merging} className="bg-blue-600 hover:bg-blue-700 gap-1">
              {merging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Merge className="w-4 h-4" />}
              מזג הכל
            </Button>
          )}
        </div>
      </div>

      {duplicates.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-800 mb-2">אין כפילויות!</h2>
            <p className="text-slate-500">כל אנשי הקשר ייחודיים לפי מספרי טלפון</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {duplicates.map((group, idx) => (
            <Card key={idx} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox checked={selected.has(idx)} onCheckedChange={() => toggleSelect(idx)} className="mt-1" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-3">
                      <Phone className="w-4 h-4 text-orange-500" />
                      <span className="text-sm font-medium text-slate-600" dir="ltr">{group.phone}</span>
                      <Badge variant="secondary" className="text-[10px]">{group.contacts.length} כפילויות</Badge>
                    </div>
                    <div className="space-y-2">
                      {group.contacts.map((c, ci) => (
                        <div key={c.id} className="flex items-center justify-between bg-slate-50 rounded-lg p-3">
                          <div>
                            <p className="font-medium text-sm text-slate-800">{c.full_name}</p>
                            <p className="text-xs text-slate-400">
                              {c.city && `${c.city} | `}
                              {c.assigned_to && `יוזר: ${c.assigned_to}`}
                            </p>
                            {(c.tags || []).length > 0 && (
                              <div className="flex gap-1 mt-1">
                                {c.tags.map((t, i) => (
                                  <Badge key={i} variant="secondary" className="text-[10px]">{t}</Badge>
                                ))}
                              </div>
                            )}
                          </div>
                          {ci === 0 && <Badge className="bg-blue-100 text-blue-700 text-[10px]">ראשי</Badge>}
                        </div>
                      ))}
                    </div>
                    {isAdmin && group.contacts.some(c => c.assigned_to !== group.contacts[0].assigned_to) && (
                      <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertTriangle className="w-4 h-4 text-yellow-600" />
                          <Label className="text-xs text-yellow-700">אנשי קשר ממקורות שונים - בחר למי לשייך:</Label>
                        </div>
                        <Select onValueChange={v => mergeGroup(group, v)}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="בחר יוזר" />
                          </SelectTrigger>
                          <SelectContent>
                            {[...new Set(group.contacts.map(c => c.assigned_to).filter(Boolean))].map(email => {
                              const member = members.find(m => m.email === email);
                              return (
                                <SelectItem key={email} value={email}>
                                  {member?.full_name || email}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    {(!isAdmin || !group.contacts.some(c => c.assigned_to !== group.contacts[0].assigned_to)) && (
                      <Button 
                        variant="outline" size="sm" className="mt-2 gap-1 text-blue-600"
                        onClick={() => mergeGroup(group)}
                        disabled={merging}
                      >
                        <Merge className="w-3 h-3" />
                        מזג קבוצה זו
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}