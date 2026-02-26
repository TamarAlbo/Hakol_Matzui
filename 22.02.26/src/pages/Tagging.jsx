import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  Tag, Plus, ChevronLeft, ChevronRight, Check, Loader2, Settings, Trash2, 
  ArrowRight, ArrowLeft, Edit
} from "lucide-react";
import { toast } from "sonner";

export default function Tagging() {
  const { user, orgId, isAdmin } = useAuth();
  const [tags, setTags] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState("manage"); // manage | tag
  const [showAll, setShowAll] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [showAddTag, setShowAddTag] = useState(false);
  const [editForm, setEditForm] = useState({});

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    const filter = isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email };
    const [t, c] = await Promise.all([
      base44.entities.Tag.filter({ org_id: orgId }),
      base44.entities.Contact.filter(filter, "full_name")
    ]);
    setTags(t);
    
    // Sort: Hebrew A-Z first, then numbers/weird names
    const sorted = c.sort((a, b) => {
      const aName = (a.full_name || "").trim();
      const bName = (b.full_name || "").trim();
      const aIsHebrew = /^[\u0590-\u05FF]/.test(aName);
      const bIsHebrew = /^[\u0590-\u05FF]/.test(bName);
      const aIsLetter = /^[a-zA-Z\u0590-\u05FF]/.test(aName);
      const bIsLetter = /^[a-zA-Z\u0590-\u05FF]/.test(bName);
      
      if (aIsLetter && !bIsLetter) return -1;
      if (!aIsLetter && bIsLetter) return 1;
      return aName.localeCompare(bName, "he");
    });
    
    setContacts(sorted);
    
    // Find first untagged
    if (!showAll) {
      const firstUntagged = sorted.findIndex(c => !c.is_tagged);
      if (firstUntagged >= 0) setCurrentIndex(firstUntagged);
    }
    
    setLoading(false);
  }

  async function addTag() {
    if (!newTag.trim()) return;
    await base44.entities.Tag.create({ org_id: orgId, name: newTag.trim() });
    setNewTag("");
    setShowAddTag(false);
    toast.success("תגית נוספה");
    loadData();
  }

  async function deleteTag(id) {
    if (!confirm("למחוק את התגית?")) return;
    await base44.entities.Tag.delete(id);
    toast.success("התגית נמחקה");
    loadData();
  }

  function startTagging() {
    if (contacts.length === 0) {
      toast.error("אין אנשי קשר לתיוג");
      return;
    }
    setMode("tag");
    const c = contacts[currentIndex];
    setEditForm({
      full_name: c.full_name || "",
      city: c.city || "",
      phone1: c.phone1 || "",
      tags: c.tags || [],
    });
  }

  function toggleTagOnContact(tagName) {
    const current = editForm.tags || [];
    if (current.includes(tagName)) {
      setEditForm({ ...editForm, tags: current.filter(t => t !== tagName) });
    } else {
      setEditForm({ ...editForm, tags: [...current, tagName] });
    }
  }

  async function saveAndNext() {
    setSaving(true);
    const c = contacts[currentIndex];
    await base44.entities.Contact.update(c.id, {
      full_name: editForm.full_name,
      city: editForm.city,
      phone1: editForm.phone1,
      tags: editForm.tags,
      is_tagged: true,
    });

    // Move to next
    let nextIdx = currentIndex + 1;
    if (!showAll) {
      // Find next untagged
      for (let i = nextIdx; i < contacts.length; i++) {
        if (!contacts[i].is_tagged) {
          nextIdx = i;
          break;
        }
      }
    }

    if (nextIdx >= contacts.length) {
      toast.success("סיימת לתייג את כל אנשי הקשר!");
      setMode("manage");
      loadData();
    } else {
      setCurrentIndex(nextIdx);
      const next = contacts[nextIdx];
      setEditForm({
        full_name: next.full_name || "",
        city: next.city || "",
        phone1: next.phone1 || "",
        tags: next.tags || [],
      });
    }
    setSaving(false);
  }

  function goTo(dir) {
    const newIdx = currentIndex + dir;
    if (newIdx < 0 || newIdx >= contacts.length) return;
    setCurrentIndex(newIdx);
    const c = contacts[newIdx];
    setEditForm({
      full_name: c.full_name || "",
      city: c.city || "",
      phone1: c.phone1 || "",
      tags: c.tags || [],
    });
  }

  const taggedCount = contacts.filter(c => c.is_tagged).length;
  const remainingCount = contacts.length - taggedCount;

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">תיוגים</h1>
          <p className="text-slate-500 text-sm">
            {taggedCount} תוייגו | {remainingCount} נותרו
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Button variant="outline" size="sm" onClick={() => setShowAddTag(true)} className="gap-1">
              <Plus className="w-4 h-4" />
              תגית חדשה
            </Button>
          )}
          {mode === "manage" ? (
            <Button size="sm" onClick={startTagging} className="bg-blue-600 hover:bg-blue-700 gap-1">
              <Tag className="w-4 h-4" />
              התחל תיוג
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => { setMode("manage"); loadData(); }}>
              חזור לניהול
            </Button>
          )}
        </div>
      </div>

      {mode === "manage" && (
        <>
          {/* Tags management */}
          <Card className="border-0 shadow-sm mb-6">
            <CardHeader>
              <CardTitle className="text-lg">תגיות הארגון ({tags.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <div key={tag.id} className="flex items-center gap-1 bg-blue-50 border border-blue-200 rounded-full px-3 py-1.5">
                    <span className="text-sm font-medium text-blue-700">{tag.name}</span>
                    {isAdmin && (
                      <button onClick={() => deleteTag(tag.id)} className="text-blue-400 hover:text-red-500 mr-1">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
                {tags.length === 0 && <p className="text-slate-400">אין תגיות - הוסף תגית חדשה</p>}
              </div>
            </CardContent>
          </Card>

          {/* Options */}
          <div className="flex gap-2 mb-4">
            <Button 
              variant={showAll ? "default" : "outline"} size="sm"
              onClick={() => { setShowAll(true); setCurrentIndex(0); }}
            >
              כל אנשי הקשר (א-ב)
            </Button>
            <Button 
              variant={!showAll ? "default" : "outline"} size="sm"
              onClick={() => { setShowAll(false); }}
            >
              רק שלא תוייגו
            </Button>
          </div>
        </>
      )}

      {/* Tagging Mode */}
      {mode === "tag" && contacts.length > 0 && (
        <Card className="border-0 shadow-sm max-w-2xl mx-auto">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">
                תיוג איש קשר ({currentIndex + 1} / {contacts.length})
              </CardTitle>
              <div className="flex gap-1">
                <Button variant="outline" size="icon" onClick={() => goTo(-1)} disabled={currentIndex === 0}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={() => goTo(1)} disabled={currentIndex >= contacts.length - 1}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${((currentIndex + 1) / contacts.length) * 100}%` }}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>שם</Label>
              <Input value={editForm.full_name || ""} onChange={e => setEditForm({...editForm, full_name: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>עיר</Label>
                <Input value={editForm.city || ""} onChange={e => setEditForm({...editForm, city: e.target.value})} />
              </div>
              <div>
                <Label>טלפון</Label>
                <Input value={editForm.phone1 || ""} onChange={e => setEditForm({...editForm, phone1: e.target.value})} dir="ltr" />
              </div>
            </div>

            {/* Tags */}
            <div>
              <Label className="mb-2 block">תגיות</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => {
                  const isSelected = (editForm.tags || []).includes(tag.name);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleTagOnContact(tag.name)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
                        isSelected
                          ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200"
                          : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 inline ml-1" />}
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button 
              onClick={saveAndNext} 
              disabled={saving} 
              className="w-full bg-blue-600 hover:bg-blue-700 gap-2 h-12 text-base"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeft className="w-4 h-4" />}
              שמור והמשך
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Add Tag Dialog */}
      <Dialog open={showAddTag} onOpenChange={setShowAddTag}>
        <DialogContent className="sm:max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>הוספת תגית חדשה</DialogTitle>
          </DialogHeader>
          <div>
            <Label>שם התגית</Label>
            <Input value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="לדוגמא: תורם, מתנדב..." />
          </div>
          <DialogFooter>
            <Button onClick={addTag} className="bg-blue-600 hover:bg-blue-700">הוסף</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}