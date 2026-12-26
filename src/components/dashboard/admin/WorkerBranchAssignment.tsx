import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { Users, MapPin, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface StaffProfile {
  id: string;
  name: string;
  phone: string | null;
  role: string;
  branch_id: string | null;
}

interface Branch {
  id: string;
  name: string;
}

export function WorkerBranchAssignment() {
  const queryClient = useQueryClient();
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  const { data: staff, isLoading: workersLoading } = useQuery({
    queryKey: ["workers-for-assignment"],
    queryFn: async () => {
      const [{ data, error }, { data: partnerRows }] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .in("role", ["worker", "partner"])
          .order("name"),
        supabase.from("partners").select("profile_id, branch_id"),
      ]);
      if (error) throw error;
      const partnerMap = new Map((partnerRows || []).map((p) => [p.profile_id, p.branch_id]));
      return (data || []).map((u) => ({
        ...u,
        branch_id: u.branch_id ?? partnerMap.get(u.id) ?? null,
      })) as StaffProfile[];
    },
  });

  const { data: branches } = useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data as Branch[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      userId,
      role,
      branchId,
    }: {
      userId: string;
      role: string;
      branchId: string | null;
    }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ branch_id: branchId })
        .eq("id", userId);
      if (error) throw error;
      if (role === "partner") {
        await supabase
          .from("partners")
          .update({ branch_id: branchId })
          .eq("profile_id", userId);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workers-for-assignment"] });
      toast.success("Branch assignment updated");
    },
    onError: (error) => {
      toast.error("Failed to update assignment: " + error.message);
    },
  });

  const handleAssignmentChange = (userId: string, branchId: string) => {
    setAssignments((prev) => ({ ...prev, [userId]: branchId }));
  };

  const handleSave = (user: StaffProfile) => {
    const raw = assignments[user.id];
    if (!raw) return;
    const branchId = raw === "none" ? null : raw;
    updateMutation.mutate({ userId: user.id, role: user.role, branchId });
  };

  const getBranchName = (branchId: string | null) => {
    if (!branchId || !branches) return "Unassigned";
    return branches.find((b) => b.id === branchId)?.name || "Unknown";
  };

  if (workersLoading) {
    return <div className="text-center py-8 text-muted-foreground">Loading branch assignments...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Staff &amp; Partner Branch Assignments
        </CardTitle>
      </CardHeader>
      <CardContent>
        {staff && staff.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Current Branch</TableHead>
                  <TableHead>Assign To</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((member) => {
                  const selected = assignments[member.id] ?? (member.branch_id || "none");
                  const currentVal = member.branch_id || "none";
                  return (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">{member.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="capitalize text-xs">
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>{member.phone || "-"}</TableCell>
                      <TableCell>
                        <Badge variant={member.branch_id ? "default" : "outline"}>
                          <MapPin className="h-3 w-3 mr-1" />
                          {getBranchName(member.branch_id)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={selected}
                          onValueChange={(value) => handleAssignmentChange(member.id, value)}
                        >
                          <SelectTrigger className="w-[155px]">
                            <SelectValue placeholder="Select branch" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Unassigned</SelectItem>
                            {branches?.map((branch) => (
                              <SelectItem key={branch.id} value={branch.id}>
                                {branch.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          onClick={() => handleSave(member)}
                          disabled={
                            !assignments[member.id] ||
                            selected === currentVal ||
                            updateMutation.isPending
                          }
                        >
                          <Save className="h-4 w-4 mr-1" />
                          Save
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            No workers or partners found yet.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
