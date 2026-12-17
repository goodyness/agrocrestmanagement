import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Users, Shield, UserCog, Ban, UserCheck, Trash2, MapPin } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import SuspendUserDialog from "./dialogs/SuspendUserDialog";
import { logActivity } from "@/lib/activityLogger";

interface Profile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  profile_photo: string | null;
  role: string;
  branch_id: string | null;
  effective_role?: string;
  effective_branch_id?: string | null;
  created_at: string;
  is_suspended?: boolean;
  suspended_at?: string | null;
  suspended_reason?: string | null;
}

interface Branch {
  id: string;
  name: string;
}

const UsersTab = () => {
  const queryClient = useQueryClient();
  const [users, setUsers] = useState<Profile[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    void fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const [
      { data: profileRows, error },
      { data: branchRows },
      { data: partnerRows },
      { data: roleRows },
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("branches").select("id, name").eq("is_active", true).order("name"),
      supabase.from("partners").select("profile_id, branch_id"),
      supabase.from("user_roles").select("user_id, role"),
    ]);

    if (error) {
      toast.error("Failed to load users");
      setLoading(false);
      return;
    }

    const partnerByUser = new Map(
      (partnerRows || []).map((p) => [p.profile_id, p]),
    );
    const rolesByUser = new Map<string, string[]>();
    for (const r of roleRows || []) {
      const list = rolesByUser.get(r.user_id) || [];
      list.push(r.role);
      rolesByUser.set(r.user_id, list);
    }

    const enriched: Profile[] = (profileRows || []).map((u) => {
      const partner = partnerByUser.get(u.id);
      const roles = rolesByUser.get(u.id) || [];
      let effectiveRole = u.role as string;
      if (roles.includes("farm_manager")) effectiveRole = "farm_manager";
      else if (roles.includes("admin") || u.role === "admin") effectiveRole = "admin";
      else if (roles.includes("partner") || u.role === "partner" || partner) effectiveRole = "partner";

      return {
        ...u,
        effective_role: effectiveRole,
        effective_branch_id: u.branch_id ?? partner?.branch_id ?? null,
      };
    });

    setUsers(enriched);
    setBranches(branchRows || []);
    setLoading(false);
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (newRole === "admin") {
      const { data: adminCheck } = await supabase.rpc("admin_exists");
      if (adminCheck) {
        toast.error("An admin account already exists. Only one admin is allowed.");
        return;
      }
    }

    const target = users.find((u) => u.id === userId);
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole as any })
      .eq("id", userId);

    if (error) {
      toast.error("Failed to update user role");
    } else {
      if (newRole === "partner") {
        const { data: existing } = await supabase.from("partners").select("id").eq("profile_id", userId).maybeSingle();
        if (!existing) {
          await supabase.from("partners").insert({
            profile_id: userId,
            branch_id: target?.effective_branch_id ?? null,
          } as any);
        }
      }
      queryClient.invalidateQueries({ queryKey: ["workers-for-assignment"] });
      toast.success("User role updated successfully");
      void fetchUsers();
    }
  };

  const handleBranchChange = async (user: Profile, value: string) => {
    const newBranchId = value === "none" ? null : value;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ branch_id: newBranchId })
        .eq("id", user.id);

      if (error) {
        toast.error("Failed to update branch: " + error.message);
        return;
      }

      if (user.effective_role === "partner" || user.role === "partner") {
        await supabase
          .from("partners")
          .update({ branch_id: newBranchId })
          .eq("profile_id", user.id);
      }

      const branchName = branches.find((b) => b.id === newBranchId)?.name || "Unassigned";
      await logActivity("update", "user", user.id, {
        action: "branch_assigned",
        branch: branchName,
        user_name: user.name,
      });

      queryClient.invalidateQueries({ queryKey: ["workers-for-assignment"] });
      toast.success(`Branch updated to ${branchName}`);
      void fetchUsers();
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspendClick = (user: Profile) => {
    setSelectedUser(user);
    setSuspendDialogOpen(true);
  };

  const handleSuspendConfirm = async (reason: string) => {
    if (!selectedUser) return;
    setActionLoading(true);

    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) {
      toast.error("You must be logged in");
      setActionLoading(false);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        is_suspended: true,
        suspended_at: new Date().toISOString(),
        suspended_reason: reason,
        suspended_by: currentUser.id,
      })
      .eq("id", selectedUser.id);

    if (error) {
      toast.error("Failed to suspend user");
    } else {
      await logActivity("update", "user", selectedUser.id, {
        action: "suspended",
        reason,
        user_name: selectedUser.name,
      });
      toast.success(`${selectedUser.name} has been suspended`);
      void fetchUsers();
      setSuspendDialogOpen(false);
    }
    setActionLoading(false);
  };

  const handleRestoreUser = async (user: Profile) => {
    setActionLoading(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        is_suspended: false,
        suspended_at: null,
        suspended_reason: null,
        suspended_by: null,
      })
      .eq("id", user.id);

    if (error) {
      toast.error("Failed to restore user");
    } else {
      await logActivity("update", "user", user.id, {
        action: "restored",
        user_name: user.name,
      });
      toast.success(`${user.name} has been restored`);
      void fetchUsers();
    }
    setActionLoading(false);
  };

  const handleDeleteUser = async (user: Profile) => {
    if (!confirm(`Permanently delete ${user.name}? Their historical records (production, mortality, expenses, etc.) will be preserved but no longer tagged to them. This cannot be undone.`)) return;
    setActionLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("delete-user", { body: { user_id: user.id } });
      if (error || (data as any)?.error) throw new Error(error?.message || (data as any)?.error);
      await logActivity("delete", "user", user.id, { user_name: user.name });
      toast.success(`${user.name} deleted`);
      void fetchUsers();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete user");
    }
    setActionLoading(false);
  };

  const getBranchName = (branchId: string | null | undefined) => {
    if (!branchId) return "Unassigned";
    return branches.find((b) => b.id === branchId)?.name || "Unknown";
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="text-center">Loading users...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="rounded-[22px] border-border/60 shadow-sm overflow-hidden">
        <CardHeader className="px-3.5 sm:px-6 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-lg">User Management</CardTitle>
              <CardDescription className="text-xs">Manage user accounts, roles, and branch assignments</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4">
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const displayRole = user.effective_role || user.role;
                  const branchId = user.effective_branch_id ?? null;
                  const isManager = displayRole === "farm_manager";

                  return (
                    <TableRow key={user.id} className={user.is_suspended ? "bg-destructive/5" : ""}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={user.profile_photo || ""} />
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {user.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium whitespace-nowrap">{user.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{user.email || "N/A"}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{user.phone || "N/A"}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={displayRole === "admin" ? "default" : "secondary"} className="capitalize whitespace-nowrap">
                          {displayRole === "admin" && <Shield className="h-3 w-3 mr-1" />}
                          {displayRole.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <Badge variant={branchId ? "outline" : "secondary"} className="w-fit whitespace-nowrap text-xs">
                            <MapPin className="h-3 w-3 mr-1" />
                            {getBranchName(branchId)}
                          </Badge>
                          <Select
                            value={branchId || "none"}
                            onValueChange={(value) => void handleBranchChange(user, value)}
                            disabled={actionLoading}
                          >
                            <SelectTrigger className="w-[150px] h-8 text-xs">
                              <SelectValue placeholder="Assign branch" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Unassigned</SelectItem>
                              {branches.map((branch) => (
                                <SelectItem key={branch.id} value={branch.id}>
                                  {branch.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.is_suspended ? (
                          <div>
                            <Badge variant="destructive" className="mb-1">
                              <Ban className="h-3 w-3 mr-1" />
                              Suspended
                            </Badge>
                            {user.suspended_at && (
                              <p className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(user.suspended_at), { addSuffix: true })}
                              </p>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-success border-success">
                            <UserCheck className="h-3 w-3 mr-1" />
                            Active
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                        {user.created_at ? new Date(user.created_at).toLocaleDateString() : "N/A"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {displayRole !== "admin" && (
                            <>
                              {user.is_suspended ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void handleRestoreUser(user)}
                                  disabled={actionLoading}
                                  className="text-success border-success hover:bg-success/10"
                                >
                                  <UserCheck className="h-4 w-4 mr-1" />
                                  Restore
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleSuspendClick(user)}
                                  disabled={actionLoading}
                                  className="text-destructive border-destructive hover:bg-destructive/10"
                                >
                                  <Ban className="h-4 w-4 mr-1" />
                                  Suspend
                                </Button>
                              )}
                            </>
                          )}
                          {!isManager && (
                            <Select
                              value={displayRole}
                              onValueChange={(value) => void handleRoleChange(user.id, value)}
                            >
                              <SelectTrigger className="w-28">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="worker">Worker</SelectItem>
                                <SelectItem value="partner">Partner</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                          {displayRole !== "admin" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:bg-destructive/10 h-9 w-9"
                              onClick={() => void handleDeleteUser(user)}
                              disabled={actionLoading}
                              title="Delete user"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/50 shadow-lg bg-muted/30">
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-primary" />
            <CardTitle>Permission Notes</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="flex items-start gap-2">
            <Shield className="h-4 w-4 text-primary mt-0.5" />
            <span><strong>Admin:</strong> Full access to all features, can manage users, livestock, feed, expenses, and view all reports</span>
          </p>
          <p className="flex items-start gap-2">
            <Users className="h-4 w-4 text-muted-foreground mt-0.5" />
            <span><strong>Worker:</strong> Can record daily production, sales, feed consumption, and mortality. Cannot manage system settings or users</span>
          </p>
          <p className="flex items-start gap-2">
            <Ban className="h-4 w-4 text-destructive mt-0.5" />
            <span><strong>Suspended:</strong> Cannot access the dashboard or perform any actions until restored by admin</span>
          </p>
          <p className="text-xs text-muted-foreground mt-4">
            Note: Only one admin account is allowed per system for security purposes
          </p>
        </CardContent>
      </Card>

      <SuspendUserDialog
        open={suspendDialogOpen}
        onOpenChange={setSuspendDialogOpen}
        userName={selectedUser?.name || ""}
        onConfirm={handleSuspendConfirm}
        loading={actionLoading}
      />
    </div>
  );
};

export default UsersTab;
