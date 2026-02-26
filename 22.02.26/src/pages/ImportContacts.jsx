import React, { useState, useEffect } from "react";
import { useAuth } from "../components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import { normalizeContactPhones } from "../components/contacts/PhoneNormalizer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Upload, FileSpreadsheet, Loader2, CheckCircle, AlertCircle, Eye, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const HEADER_MAP = {
  "name": "full_name", "שם": "full_name", "full name": "full_name", "first name": "full_name",
  "שם מלא": "full_name", "שם פרטי": "full_name",
  "city": "city", "עיר": "city",
  "phone": "phone1", "טלפון": "phone1", "phone 1": "phone1", "טלפון 1": "phone1",
  "mobile": "phone1", "נייד": "phone1",
  "phone 2": "phone2", "טלפון 2": "phone2",
  "phone 3": "phone3", "טלפון 3": "phone3",
  "email": "email", "מייל": "email", "e-mail": "email", "דואר אלקטרוני": "email",
  "skills": "skills", "כישורים": "skills",
  "notes": "notes", "הערות": "notes",
};

export default function ImportContacts() {
  const { user, orgId, isAdmin } = useAuth();
  const [step, setStep] = useState("upload"); // upload | preview | importing | done
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [uploadHistory, setUploadHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [members, setMembers] = useState([]);
  const [assignTo, setAssignTo] = useState(user?.email || "");

  useEffect(() => {
    loadHistory();
    if (isAdmin) loadMembers();
  }, [orgId]);

  async function loadHistory() {
    if (!orgId) return;
    const h = await base44.entities.UploadHistory.filter({ org_id: orgId }, "-created_date");
    setUploadHistory(h);
  }

  async function loadMembers() {
    if (!orgId) return;
    const m = await base44.entities.OrgMember.filter({ org_id: orgId });
    setMembers(m);
  }

  async function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setFileName(file.name);

    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url,
        json_schema: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              city: { type: "string" },
              phone1: { type: "string" },
              phone2: { type: "string" },
              phone3: { type: "string" },
              email: { type: "string" },
              skills: { type: "string" },
              notes: { type: "string" },
            }
          }
        }
      });

      if (result.status === "success" && result.output) {
        const data = Array.isArray(result.output) ? result.output : [result.output];
        // Map and normalize
        const mapped = data.map(row => {
          const contact = {
            full_name: row.name || row.full_name || row["שם"] || "",
            city: row.city || row["עיר"] || "",
            phone1: row.phone1 || row.phone || row["טלפון"] || row["נייד"] || "",
            phone2: row.phone2 || row["טלפון 2"] || "",
            phone3: row.phone3 || row["טלפון 3"] || "",
            email: row.email || row["מייל"] || "",
            skills: row.skills || row["כישורים"] || "",
            notes: row.notes || row["הערות"] || "",
          };
          return normalizeContactPhones(contact);
        }).filter(c => c.full_name || c.phone1);
        
        setRows(mapped);
        setStep("preview");
      } else {
        toast.error("שגיאה בקריאת הקובץ: " + (result.details || ""));
      }
    } catch (err) {
      toast.error("שגיאה בהעלאת הקובץ");
    }
    setUploading(false);
  }

  async function startImport() {
    setStep("importing");
    const batchId = Date.now().toString();
    const CHUNK = 10;

    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK).map(r => ({
        ...r,
        org_id: orgId,
        assigned_to: assignTo,
        uploaded_by: user.email,
        upload_batch: batchId,
        tags: [],
        is_tagged: false,
      }));
      await base44.entities.Contact.bulkCreate(chunk);
      setImportProgress(Math.min(i + CHUNK, rows.length));
    }

    // Save history
    await base44.entities.UploadHistory.create({
      org_id: orgId,
      uploaded_by: user.email,
      file_name: fileName,
      records_count: rows.length,
      batch_id: batchId,
    });

    setStep("done");
    toast.success(`${rows.length} אנשי קשר יובאו בהצלחה!`);
    loadHistory();
  }

  function reset() {
    setStep("upload");
    setRows([]);
    setFileName("");
    setImportProgress(0);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">העלאת קובץ</h1>
        <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)} className="gap-1">
          <History className="w-4 h-4" />
          היסטוריה
        </Button>
      </div>

      {/* Upload Step */}
      {step === "upload" && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8">
            <div className="text-center">
              <div className="w-20 h-20 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileSpreadsheet className="w-10 h-10 text-blue-600" />
              </div>
              <h2 className="text-xl font-semibold text-slate-800 mb-2">העלאת אנשי קשר מאקסל</h2>
              <p className="text-slate-500 mb-6">תומך בקבצי Excel ו-CSV (כולל פורמט Google Contacts)</p>
              
              {isAdmin && members.length > 0 && (
                <div className="max-w-xs mx-auto mb-4 text-right">
                  <Label>שייך ליוזר</Label>
                  <Select value={assignTo} onValueChange={setAssignTo}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {members.map(m => (
                        <SelectItem key={m.id} value={m.email}>{m.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <label className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-medium cursor-pointer hover:bg-blue-700 transition-colors">
                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                {uploading ? "מעלה..." : "בחר קובץ"}
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
              </label>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preview Step */}
      {step === "preview" && (
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              תצוגה מקדימה - {rows.length} רשומות
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b">
                    <th className="p-2 text-right text-xs font-semibold text-slate-500">#</th>
                    <th className="p-2 text-right text-xs font-semibold text-slate-500">שם</th>
                    <th className="p-2 text-right text-xs font-semibold text-slate-500">עיר</th>
                    <th className="p-2 text-right text-xs font-semibold text-slate-500">טלפון</th>
                    <th className="p-2 text-right text-xs font-semibold text-slate-500">מייל</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="border-b border-slate-50">
                      <td className="p-2 text-slate-400">{i + 1}</td>
                      <td className="p-2 font-medium">{r.full_name}</td>
                      <td className="p-2 text-slate-500">{r.city}</td>
                      <td className="p-2 text-slate-500" dir="ltr">{r.phone1}</td>
                      <td className="p-2 text-slate-500" dir="ltr">{r.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 50 && (
                <p className="text-center text-sm text-slate-400 py-2">ועוד {rows.length - 50} רשומות...</p>
              )}
            </div>
            <div className="flex gap-3 mt-4 justify-end">
              <Button variant="outline" onClick={reset}>ביטול</Button>
              <Button className="bg-blue-600 hover:bg-blue-700 gap-2" onClick={startImport}>
                <Upload className="w-4 h-4" />
                ייבא {rows.length} אנשי קשר
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Importing Step */}
      {step === "importing" && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-800 mb-2">מייבא אנשי קשר...</h2>
            <div className="w-full max-w-md mx-auto bg-slate-100 rounded-full h-3 mt-4">
              <div 
                className="bg-blue-600 h-3 rounded-full transition-all" 
                style={{ width: `${(importProgress / rows.length) * 100}%` }}
              />
            </div>
            <p className="text-sm text-slate-500 mt-2">{importProgress} / {rows.length}</p>
          </CardContent>
        </Card>
      )}

      {/* Done Step */}
      {step === "done" && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-800 mb-2">הייבוא הושלם!</h2>
            <p className="text-slate-500 mb-4">{rows.length} אנשי קשר יובאו בהצלחה</p>
            <Button onClick={reset} className="bg-blue-600 hover:bg-blue-700">
              העלאה נוספת
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Upload History */}
      {showHistory && (
        <Card className="border-0 shadow-sm mt-6">
          <CardHeader>
            <CardTitle className="text-lg">היסטוריית העלאות</CardTitle>
          </CardHeader>
          <CardContent>
            {uploadHistory.length === 0 ? (
              <p className="text-slate-400 text-center py-4">אין היסטוריית העלאות</p>
            ) : (
              <div className="space-y-2">
                {uploadHistory.map(h => (
                  <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-4 h-4 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-700">{h.file_name}</p>
                        <p className="text-xs text-slate-400">{h.uploaded_by}</p>
                      </div>
                    </div>
                    <Badge variant="secondary">{h.records_count} רשומות</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}