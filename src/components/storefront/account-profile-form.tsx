"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { KeyRound, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { updateProfileAction } from "@/actions/auth";
import type { Profile } from "@/types/database";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AccountProfileFormProps {
  profile: Profile;
}

export function AccountProfileForm({ profile }: AccountProfileFormProps) {
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData();
    formData.set("full_name", fullName);
    formData.set("phone", phone);

    startTransition(async () => {
      const result = await updateProfileAction(formData);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success ?? "Profile updated!");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Personal Information</CardTitle>
        <CardDescription>
          Update your display name and Bangladesh contact number used for
          deliveries.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-full-name">Full Name</Label>
              <Input
                id="profile-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nusrat Jahan"
                required
                minLength={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-phone">Phone Number</Label>
              <Input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                required
                minLength={7}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-email">Email Address (Read-only)</Label>
            <Input
              id="profile-email"
              type="email"
              value={profile.email}
              disabled
              className="bg-muted/50"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="submit"
              disabled={isPending}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>

            <Link
              href="/reset-password"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <KeyRound className="mr-1.5 h-3.5 w-3.5" />
              Change Password
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}