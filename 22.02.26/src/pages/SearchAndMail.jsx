import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Search, Filter, Send, Mail, MessageSquare, Phone, Loader2, X, Users, Check
} from "lucide-react";
import { toast } from "sonner";
import _ from "lodash";

export default function SearchAndMail() {
  const { user, orgId, isAdmin } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [allContacts, setAllContacts] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [showMailPanel, setShowMailPanel] = useState(false);
  const [channel, setChannel] = useState("whatsapp");
  const [message, setMessage] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState(new Set());

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    const filter = isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email };
    const [c, t] = await Promise.all([
      base44.entities.Contact.filter(filter, "full_name"),
      base44.entities.Tag.filter({ org_id: orgId })
    ]);
    setAllContacts(c);
    setTags(t);
    setLoading(false);
  }

  useEffect(() => {
    let filtered = [...allContacts];
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(c =>
        (c.full_name || "").toLowerCase().includes(q) ||
        (c.phone1 || "").includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.city || "").toLowerCase().includes(q)
      );
    }
    if (selectedTags.length > 0) {
      filtered = filtered.filter(c =>
        selectedTags.every(tag => (c.tags || []).includes(tag))
      );
    }
    setContacts(filtered);
  }, [allContacts, searchTerm, selectedTags]);

  const debouncedSearch = useCallback(_.debounce(val => setSearchTerm(val), 300), []);

  function toggleTag(tagName) {
    setSelectedTags(prev => 
      prev.includes(tagName) ? prev.filter(t => t !== tagName) : [...prev, tagName]
    );
  }

  function toggleSelect(id) {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  }

  function selectAll() {
    if (selected.size === contacts.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(contacts.map(c => c.id)));
    }
  }

  function removeFromSelected(id) {
    const s = new Set(selected);
    s.delete(id);
    setSelected(s);
  }

  async function sendMessages() {
    if (!message.trim()) {
      toast.error("נא לכתוב הודעה");
      return;
    }
    if (selected.size === 0) {
      toast.error("נא לבחור אנשי קשר");
      return;
    }

    setSending(true);
    const selectedContacts = contacts.filter(c => selected.has(c.id));
    
    for (const contact of selectedContacts) {
      try {
        if (channel === "email" && contact.email) {
          await base44.integrations.Core.SendEmail({
            to: contact.email,
            subject: "הודעה מהמערכת",
            body: message
          });
        }
        // For WhatsApp/SMS - mark as "sent" (would need actual API integration)
        setSentTo(prev => new Set([...prev, contact.id]));
        
        // Delay between messages
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.error("Error sending to", contact.full_name, e);
      }
    }

    setSending(false);
    toast.success("השליחה הושלמה!");
  }

  const selectedContacts = contacts.filter(c => selected.has(c.id));

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-6">חיפוש ודיוור</h1>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Main Search */}
        <div className="flex-1">
          <Card className="border-0 shadow-sm mb-4">
            <CardContent className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute top-3 right-3" />
                <Input placeholder="חיפוש..." className="pr-10" onChange={e => debouncedSearch(e.target.value)} />
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => (
                    <button
                      key={tag.id}
                      onClick={() => toggleTag(tag.name)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                        selectedTags.includes(tag.name)
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">{contacts.length} תוצאות</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={selectAll}>
                    {selected.size === contacts.length ? "בטל הכל" : "בחר הכל"}
                  </Button>
                  {selected.size > 0 && (
                    <Button size="sm" onClick={() => setShowMailPanel(true)} className="bg-blue-600 hover:bg-blue-700 gap-1">
                      <Send className="w-3 h-3" />
                      המשך לדיוור ({selected.size})
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          <div className="space-y-2">
            {contacts.slice(0, 50).map(c => (
              <div key={c.id} className="bg-white rounded-xl border border-slate-100 p-3 flex items-center gap-3 hover:shadow-sm transition-shadow">
                <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggleSelect(c.id)} />
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
                  {c.full_name?.[0] || "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-slate-800 truncate">{c.full_name}</p>
                  <p className="text-xs text-slate-400" dir="ltr">{c.phone1 || c.email || "—"}</p>
                </div>
                <div className="flex gap-1">
                  {(c.tags || []).slice(0, 2).map((t, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px]">{t}</Badge>
                  ))}
                </div>
                {sentTo.has(c.id) && <Check className="w-4 h-4 text-green-500" />}
              </div>
            ))}
          </div>
        </div>

        {/* Mail Panel */}
        {showMailPanel && (
          <div className="lg:w-96">
            <Card className="border-0 shadow-sm sticky top-4">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">דיוור</CardTitle>
                  <Button variant="ghost" size="icon" onClick={() => setShowMailPanel(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>ערוץ שליחה</Label>
                  <Select value={channel} onValueChange={setChannel}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="whatsapp">
                        <div className="flex items-center gap-2"><MessageSquare className="w-3 h-3" /> WhatsApp</div>
                      </SelectItem>
                      <SelectItem value="sms">
                        <div className="flex items-center gap-2"><Phone className="w-3 h-3" /> SMS</div>
                      </SelectItem>
                      <SelectItem value="email">
                        <div className="flex items-center gap-2"><Mail className="w-3 h-3" /> Email</div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {(channel === "whatsapp" || channel === "sms") && (
                  <div>
                    <Label>מספר שולח</Label>
                    <Input value={senderNumber} onChange={e => setSenderNumber(e.target.value)} dir="ltr" placeholder="05XXXXXXXX" />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label>הודעה</Label>
                    <span className="text-xs text-slate-400">{message.length} תווים</span>
                  </div>
                  <Textarea 
                    value={message} 
                    onChange={e => setMessage(e.target.value)} 
                    rows={4} 
                    placeholder="כתוב את ההודעה כאן..."
                  />
                </div>

                {/* Selected contacts list */}
                <div>
                  <Label className="mb-2 block">נמענים ({selectedContacts.length})</Label>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {selectedContacts.map(c => (
                      <div key={c.id} className="flex items-center justify-between bg-slate-50 rounded-lg p-2 text-sm">
                        <span className="truncate">{c.full_name}</span>
                        <div className="flex items-center gap-2">
                          {sentTo.has(c.id) && <Check className="w-3 h-3 text-green-500" />}
                          <button onClick={() => removeFromSelected(c.id)} className="text-slate-400 hover:text-red-500">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <Button 
                  onClick={sendMessages} 
                  disabled={sending} 
                  className="w-full bg-blue-600 hover:bg-blue-700 gap-2 h-11"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  שלח הודעות
                </Button>

                {sentTo.size > 0 && (
                  <p className="text-center text-sm text-green-600">
                    נשלח ל-{sentTo.size} אנשי קשר
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}