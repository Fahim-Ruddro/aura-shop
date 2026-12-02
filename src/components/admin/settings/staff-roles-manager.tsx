"use client";

import { useState, useTransition } from "react";
import { Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  assignStaffByEmailAction,
  updateUserRoleAction,
} from "@/actions/settings";
import type { Profile, UserRole } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface StaffRolesManagerProps {
  staffAccounts: Profile[];
  currentAdminId: string;
}

export function StaffRolesManager({
  staffAccounts,
  currentAdminId,
}: StaffRolesManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("staff");

  function handleRoleChange(userId: string, nextRole: UserRole) {
    startTransition(async () => {
      const res = await updateUserRoleAction(userId, nextRole);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Role updated to ${nextRole}.`);
    });
  }

  function handleAssignByEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await assignStaffByEmailAction(inviteEmail, inviteRole);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Assigned ${inviteRole} role to ${inviteEmail}.`);
      setInviteEmail("");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          Staff &amp; Admin Accounts ({staffAccounts.length})
        </CardTitle>
        <CardDescription>
          Manage internal team roles (Staff, Manager, Admin) or promote a registered account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form
          onSubmit={handleAssignByEmail}
          className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/20 p-4"
        >
          <div className="min-w-60 flex-1 space-y-1.5">
            <Label htmlFor="staff-email-input">
              Assign Role by Account Email
            </Label>
            <Input
              id="staff-email-input"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@example.com"
              required
            />
          </div>

          <div className="w-40 space-y-1.5">
            <Label htmlFor="staff-role-select">Role</Label>
            <select
              id="staff-role-select"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
            >
              <option value="staff">Staff</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="mr-1.5 h-4 w-4" />
            )}
            Assign Role
          </Button>
        </form>

        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Current Role</TableHead>
                <TableHead className="text-right">Change Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffAccounts.map((member) => {
                const isSelf = member.id === currentAdminId;
                return (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      {member.full_name || "Unnamed"}{" "}
                      {isSelf && (
                        <Badge variant="outline" className="ml-1 text-[10px]">
                          You
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{member.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className="uppercase text-xs font-semibold"
                      >
                        {member.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <select
                        aria-label={`Change role for ${member.email}`}
                        disabled={isPending || isSelf}
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(
                            member.id,
                            e.target.value as UserRole
                          )
                        }
                        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium disabled:opacity-50"
                      >
                        <option value="staff">Staff</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Admin</option>
                        <option value="customer">Demote to Customer</option>
                      </select>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
