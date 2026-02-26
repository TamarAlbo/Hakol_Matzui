import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "./utils";
import { AuthProvider, useAuth } from "./components/auth/useAuth";
import { base44 } from "@/api/base44Client";
import {
  LayoutDashboard, Users, Tags, Upload, Search, Megaphone,
  ClipboardList, Settings, LogOut, Menu, X, ChevronDown,
  Building2, Bot, BarChart3, Brain, MessageSquare, Sparkles, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";

function AccessDeniedScreen() {
  const { user } = useAuth();
  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <X className="w-8 h-8 text-red-500" />
        </div>
        <h1 className="text-2xl font-bold text-slate-800 mb-2">אין גישה למערכת</h1>
        <p className="text-slate-500 mb-6">
          המשתמש {user?.email} אינו רשום בשום ארגון במערכת. פנה למנהל הארגון שלך לקבלת גישה.
        </p>
        <Button onClick={() => { import("@/api/base44Client").then(m => m.base44.auth.logout()); }} variant="outline">
          <LogOut className="w-4 h-4 ml-2" />
          התנתקות
        </Button>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto mb-4" />
        <p className="text-slate-500 font-medium">טוען את המערכת...</p>
      </div>
    </div>
  );
}

function AppShell({ children, currentPageName }) {
  const { user, organization, isSuperAdmin, isAdmin, loading, accessDenied } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) return <LoadingScreen />;
  if (accessDenied) return <AccessDeniedScreen />;

  const navItems = [];

  // Dashboard - everyone
  navItems.push({ label: "דשבורד", icon: LayoutDashboard, page: "Dashboard" });

  // Super Admin items
  if (isSuperAdmin) {
    navItems.push({ label: "ניהול ארגונים", icon: Building2, page: "SuperAdmin" });
  }

  // Admin items
  if (isAdmin) {
    navItems.push({ label: "ניהול יוזרים", icon: Settings, page: "ManageUsers" });
  }

  // CRM - everyone with org
  navItems.push({ label: "אנשי קשר", icon: Users, page: "Contacts" });
  navItems.push({ label: "תיוגים", icon: Tags, page: "Tagging" });
  navItems.push({ label: "העלאת קובץ", icon: Upload, page: "ImportContacts" });
  navItems.push({ label: "מיזוג כפילויות", icon: Users, page: "MergeDuplicates" });
  navItems.push({ label: "חיפוש ודיוור", icon: Search, page: "SearchAndMail" });
  navItems.push({ label: "קמפיינים", icon: Megaphone, page: "Campaigns" });
  navItems.push({ label: "פעילויות", icon: ClipboardList, page: "Activities" });

  // Future / Placeholder
  navItems.push({ type: "divider" });
  navItems.push({ label: "פילוח חכם", icon: BarChart3, page: "ComingSoon", badge: "בקרוב" });
  navItems.push({ label: "המלצות AI", icon: Brain, page: "ComingSoon", badge: "בקרוב" });
  navItems.push({ label: "סוכן AI", icon: MessageSquare, page: "ComingSoon", badge: "בקרוב" });

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 right-0 z-50 w-64 bg-white border-l border-slate-200 shadow-xl
        transform transition-transform duration-300 ease-in-out
        lg:relative lg:translate-x-0
        ${sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"}
      `}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-5 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-800">הכל מצוי</h1>
                {organization && (
                  <p className="text-xs text-slate-400">{organization.name}</p>
                )}
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {navItems.map((item, idx) => {
              if (item.type === "divider") {
                return <div key={idx} className="my-3 border-t border-slate-100" />;
              }
              const Icon = item.icon;
              const isActive = currentPageName === item.page;
              return (
                <Link
                  key={item.page + idx}
                  to={createPageUrl(item.page)}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                    ${isActive
                      ? "bg-blue-50 text-blue-700 shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-800"
                    }
                  `}
                >
                  <Icon className={`w-4.5 h-4.5 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && (
                    <span className="text-[10px] bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-bold">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* User */}
          <div className="p-4 border-t border-slate-100">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                {user?.full_name?.[0] || "?"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-700 truncate">{user?.full_name}</p>
                <p className="text-xs text-slate-400 truncate">{user?.email}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-slate-500 hover:text-red-600"
              onClick={() => {
                base44.auth.logout();
              }}
            >
              <LogOut className="w-4 h-4 ml-2" />
              התנתקות
            </Button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <main className="flex-1 min-h-screen">
        {/* Top bar (mobile) */}
        <div className="lg:hidden sticky top-0 z-30 bg-white/80 backdrop-blur-lg border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-800">הכל מצוי</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
        </div>

        <div className="p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export default function Layout({ children, currentPageName }) {
  return (
    <AuthProvider>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800&display=swap');
        * { font-family: 'Heebo', sans-serif; }
        :root {
          --color-primary: #2563eb;
          --color-primary-light: #dbeafe;
          --color-accent: #eab308;
        }
      `}</style>
      <AppShell currentPageName={currentPageName}>
        {children}
      </AppShell>
    </AuthProvider>
  );
}