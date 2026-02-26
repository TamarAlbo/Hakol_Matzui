import { useState, useEffect, createContext, useContext } from "react";
import { base44 } from "@/api/base44Client";

const SUPER_ADMIN_EMAIL = "clouds770770@gmail.com";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [membership, setMembership] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    loadUser();
  }, []);

  async function loadUser() {
    try {
      const isAuth = await base44.auth.isAuthenticated();
      if (!isAuth) {
        const nextUrl = window.location.pathname !== "/login" ? window.location.href : "/";
        base44.auth.redirectToLogin(nextUrl);
        return;
      }

      const me = await base44.auth.me();
      setUser(me);

      const isSuperAdmin = me.email === SUPER_ADMIN_EMAIL;

      // Find membership
      const members = await base44.entities.OrgMember.filter({ email: me.email });
      
      if (members.length > 0) {
        const member = members[0];
        setMembership(member);
        
        // Load organization
        try {
          const allOrgs = await base44.entities.Organization.list();
          const org = allOrgs.find(o => o.id === member.org_id);
          if (org) {
            setOrganization(org);
          }
        } catch (e) {
          console.error("Error loading org", e);
        }
      } else if (!isSuperAdmin) {
        setAccessDenied(true);
      }

      setLoading(false);
    } catch (e) {
      console.error(e);
      base44.auth.redirectToLogin();
    }
  }

  const isSuperAdmin = user?.email === SUPER_ADMIN_EMAIL;
  const isAdmin = membership?.role === "admin" || isSuperAdmin;
  const isUser = membership?.role === "user";
  const orgId = membership?.org_id || null;

  const value = {
    user,
    membership,
    organization,
    loading,
    accessDenied,
    isSuperAdmin,
    isAdmin,
    isUser,
    orgId,
    reload: loadUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export { SUPER_ADMIN_EMAIL };