import { Suspense, lazy, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import SuspensionOverlay from "@/components/dashboard/SuspensionOverlay";

const AdminDashboard = lazy(() => import("@/components/dashboard/AdminDashboard"));
const WorkerDashboard = lazy(() => import("@/components/dashboard/WorkerDashboard"));
const PartnerDashboard = lazy(() => import("@/components/dashboard/PartnerDashboard"));
const FarmManagerDashboard = lazy(() => import("@/components/dashboard/FarmManagerDashboard"));

interface UserProfile {
  role: string;
  name: string;
  is_suspended: boolean;
  suspended_at: string | null;
  suspended_reason: string | null;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Set up auth state listener first
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (!session) {
        navigate("/auth");
      }
    });

    // Then check for existing session
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      if (!user) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (user) {
      // Fetch user profile to get role and suspension status
      const fetchUserProfile = async () => {
        const [{ data, error }, { data: roleRows }, { data: partnerRow }] = await Promise.all([
          supabase
            .from("profiles")
            .select("role, name, is_suspended, suspended_at, suspended_reason")
            .eq("id", user.id)
            .single(),
          supabase.from("user_roles").select("role").eq("user_id", user.id),
          supabase.from("partners").select("id").eq("profile_id", user.id).maybeSingle(),
        ]);

        const roles = (roleRows || []).map((r) => r.role);
        if (!error && data) {
          let resolvedRole = data.role;
          if (roles.includes("farm_manager")) resolvedRole = "farm_manager";
          else if (roles.includes("admin") || data.role === "admin") resolvedRole = "admin";
          else if (roles.includes("partner") || data.role === "partner" || partnerRow) resolvedRole = "partner";
          setUserProfile({ ...data, role: resolvedRole });
        }
        setLoading(false);
      };

      fetchUserProfile();
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Show suspension overlay for suspended users (works for workers)
  if (userProfile?.is_suspended) {
    return (
      <SuspensionOverlay
        userName={userProfile.name || "User"}
        userEmail={user?.email || ""}
        reason={userProfile.suspended_reason || "No reason provided"}
        suspendedAt={userProfile.suspended_at || new Date().toISOString()}
      />
    );
  }

  const dashboardFallback = (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto"></div>
        <p className="mt-3 text-sm text-muted-foreground">Loading dashboard…</p>
      </div>
    </div>
  );

  return (
    <Suspense fallback={dashboardFallback}>
      {userProfile?.role === "farm_manager" ? (
        <FarmManagerDashboard user={user} />
      ) : userProfile?.role === "admin" ? (
        <AdminDashboard user={user} />
      ) : userProfile?.role === "partner" ? (
        <PartnerDashboard user={user} />
      ) : (
        <WorkerDashboard user={user} />
      )}
    </Suspense>
  );
};

export default Dashboard;