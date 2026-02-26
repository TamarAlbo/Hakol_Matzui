import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Plus, Search, Loader2, LayoutGrid, List, Trash2, Download, UserPlus, 
  ChevronRight, ChevronLeft, Users, Filter
} from "lucide-react";
import ContactCard from "../components/contacts/ContactCard";
import ContactDetails from "../components/contacts/ContactDetails";
import { toast } from "sonner";
import _ from "lodash";

const PAGE_SIZE = 25;

export default function Contacts() {
  const { user, orgId, isAdmin } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [allContacts, setAllContacts] = useState([]);
  const [tags, setTags] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("table"); // table | cards
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedUser, setSelectedUser] = useState("all");
  const [selected, setSelected] = useState(new Set());
  const [page, setPage] = useState(0);
  const [editContact, setEditContact] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (orgId) loadData();
  }, [orgId]);

  async function loadData() {
    setLoading(true);
    const filter = isAdmin ? { org_id: orgId } : { org_id: orgId, assigned_to: user.email };
    const [c, t, m] = await Promise.all([
      base44.entities.Contact.filter(filter, "full_name"),
      base44.entities.Tag.filter({ org_id: orgId }),
      isAdmin ? base44.entities.OrgMember.filter({ org_id: orgId }) : Promise.resolve([])
    ]);
    setAllContacts(c);
    setTags(t);
    setMembers(m);
    setLoading(false);
  }

  // Filter and search
  useEffect(() => {
    let filtered = [...allContacts];
    
    // Search
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(c =>
        (c.full_name || "").toLowerCase().includes(q) ||
        (c.phone1 || "").includes(q) ||
        (c.phone2 || "").includes(q) ||
        (c.phone3 || "").includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.city || "").toLowerCase().includes(q)
      );
    }

    // Tags (AND logic)
    if (selectedTags.length > 0) {
      filtered = filtered.filter(c =>
        selectedTags.every(tag => (c.tags || []).includes(tag))
      );
    }

    // User filter (admin only)
    if (selectedUser !== "all") {
      filtered = filtered.filter(c => c.assigned_to === selectedUser);
    }

    setContacts(filtered);
    setPage(0);
    setSelected(new Set());
  }, [allContacts, searchTerm, selectedTags, selectedUser]);

  const debouncedSearch = useCallback(
    _.debounce((val) => setSearchTerm(val), 300),
    []
  );

  const pagedContacts = contacts.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(contacts.length / PAGE_SIZE);

  function toggleSelect(id) {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  }

  function selectAll() {
    if (selected.size === pagedContacts.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pagedContacts.map(c => c.id)));
    }
  }

  async function deleteSelected() {
    if (!confirm(`למחוק ${selected.size} אנשי קשר?`)) return;
    const ids = Array.from(selected);
    // Delete in batches of 5
    for (let i = 0; i < ids.length; i += 5) {
      const batch = ids.slice(i, i + 5);
      await Promise.all(batch.map(id => base44.entities.Contact.delete(id)));
    }
    toast.success(`${ids.length} אנשי קשר נמחקו`);
    setSelected(new Set());
    loadData();
  }

  async function deleteAll() {
    if (!confirm(`למחוק את כל ${contacts.length} אנשי הקשר המוצגים?`)) return;
    if (!confirm("האם אתה בטוח? פעולה זו בלתי הפיכה!")) return;
    const ids = contacts.map(c => c.id);
    for (let i = 0; i < ids.length; i += 5) {
      const batch = ids.slice(i, i + 5);
      await Promise.all(batch.map(id => base44.entities.Contact.delete(id)));
    }
    toast.success("כל אנשי הקשר נמחקו");
    loadData();
  }

  async function exportToExcel() {
    const data = contacts.map(c => ({
      "שם": c.full_name || "",
      "עיר": c.city || "",
      "טלפון 1": c.phone1 || "",
      "טלפון 2": c.phone2 || "",
      "טלפון 3": c.phone3 || "",
      "מייל": c.email || "",
      "כישורים": c.skills || "",
      "תגיות": (c.tags || []).join(", "),
      "הערות": c.notes || "",
    }));

    // Create CSV with BOM for Hebrew support
    const headers = Object.keys(data[0] || {});
    const bom = "\uFEFF";
    let csv = bom + headers.join(",") + "\n";
    data.forEach(row => {
      csv += headers.map(h => `"${(row[h] || "").replace(/"/g, '""')}"`).join(",") + "\n";
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("הקובץ הורד בהצלחה");
  }

  function toggleTagFilter(tagName) {
    if (selectedTags.includes(tagName)) {
      setSelectedTags(selectedTags.filter(t => t !== tagName));
    } else {
      setSelectedTags([...selectedTags, tagName]);
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">אנשי קשר</h1>
          <p className="text-slate-500 text-sm">{contacts.length} אנשי קשר</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportToExcel} className="gap-1">
            <Download className="w-4 h-4" /> ייצוא
          </Button>
          <Button size="sm" onClick={() => { setEditContact({}); setShowDetails(true); }} className="bg-blue-600 hover:bg-blue-700 gap-1">
            <UserPlus className="w-4 h-4" /> הוסף איש קשר
          </Button>
        </div>
      </div>

      {/* Search and filters */}
      <div className="bg-white rounded-xl border border-slate-100 p-4 mb-4 space-y-3">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 right-3" />
            <Input 
              placeholder="חיפוש לפי שם, טלפון, מייל, עיר..." 
              className="pr-10" 
              onChange={e => debouncedSearch(e.target.value)}
            />
          </div>
          {isAdmin && (
            <Select value={selectedUser} onValueChange={setSelectedUser}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="כל היוזרים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל היוזרים</SelectItem>
                {members.map(m => (
                  <SelectItem key={m.id} value={m.email}>{m.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex gap-1">
            <Button variant={view === "table" ? "default" : "outline"} size="icon" onClick={() => setView("table")}>
              <List className="w-4 h-4" />
            </Button>
            <Button variant={view === "cards" ? "default" : "outline"} size="icon" onClick={() => setView("cards")}>
              <LayoutGrid className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Tags filter */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Filter className="w-4 h-4 text-slate-400 mt-1" />
            {tags.map(tag => (
              <button
                key={tag.id}
                onClick={() => toggleTagFilter(tag.name)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  selectedTags.includes(tag.name)
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                }`}
              >
                {tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-4 flex items-center justify-between">
          <span className="text-sm text-blue-700 font-medium">{selected.size} נבחרו</span>
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" onClick={deleteSelected} className="gap-1">
              <Trash2 className="w-3 h-3" /> מחק נבחרים
            </Button>
          </div>
        </div>
      )}

      {/* Table view */}
      {view === "table" ? (
        <div className="bg-white rounded-xl border border-slate-100 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="p-3 text-right w-10">
                  <Checkbox checked={selected.size === pagedContacts.length && pagedContacts.length > 0} onCheckedChange={selectAll} />
                </th>
                <th className="p-3 text-right text-xs font-semibold text-slate-500">שם</th>
                <th className="p-3 text-right text-xs font-semibold text-slate-500 hidden md:table-cell">עיר</th>
                <th className="p-3 text-right text-xs font-semibold text-slate-500">טלפון</th>
                <th className="p-3 text-right text-xs font-semibold text-slate-500 hidden lg:table-cell">מייל</th>
                <th className="p-3 text-right text-xs font-semibold text-slate-500 hidden lg:table-cell">תגיות</th>
                {isAdmin && <th className="p-3 text-right text-xs font-semibold text-slate-500 hidden xl:table-cell">יוזר</th>}
              </tr>
            </thead>
            <tbody>
              {pagedContacts.map(c => (
                <tr 
                  key={c.id} 
                  className="border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors"
                  onClick={() => { setEditContact(c); setShowDetails(true); }}
                >
                  <td className="p-3" onClick={e => e.stopPropagation()}>
                    <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggleSelect(c.id)} />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
                        {c.full_name?.[0] || "?"}
                      </div>
                      <span className="font-medium text-slate-800 text-sm">{c.full_name}</span>
                    </div>
                  </td>
                  <td className="p-3 text-sm text-slate-500 hidden md:table-cell">{c.city || "—"}</td>
                  <td className="p-3 text-sm text-slate-500" dir="ltr">{c.phone1 || "—"}</td>
                  <td className="p-3 text-sm text-slate-500 hidden lg:table-cell" dir="ltr">{c.email || "—"}</td>
                  <td className="p-3 hidden lg:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {(c.tags || []).slice(0, 3).map((t, i) => (
                        <Badge key={i} variant="secondary" className="text-[10px]">{t}</Badge>
                      ))}
                      {(c.tags || []).length > 3 && <Badge variant="secondary" className="text-[10px]">+{c.tags.length - 3}</Badge>}
                    </div>
                  </td>
                  {isAdmin && (
                    <td className="p-3 text-xs text-slate-400 hidden xl:table-cell">{c.assigned_to || "—"}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {pagedContacts.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <Users className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>אין אנשי קשר להצגה</p>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pagedContacts.map(c => (
            <ContactCard 
              key={c.id} 
              contact={c} 
              selected={selected.has(c.id)}
              onSelect={toggleSelect}
              onClick={(c) => { setEditContact(c); setShowDetails(true); }}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-sm text-slate-500">
            עמוד {page + 1} מתוך {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Bottom actions */}
      <div className="mt-4 flex gap-2 justify-end">
        <Button variant="outline" size="sm" className="text-red-500 hover:text-red-700" onClick={deleteAll}>
          <Trash2 className="w-3 h-3 ml-1" /> מחק הכל ({contacts.length})
        </Button>
      </div>

      {/* Details dialog */}
      <ContactDetails
        contact={editContact}
        open={showDetails}
        onClose={() => { setShowDetails(false); setEditContact(null); }}
        onSaved={loadData}
      />
    </div>
  );
}