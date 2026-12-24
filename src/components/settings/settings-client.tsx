"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatNumber, formatShortDate } from "@/lib/formatters";
import type { AuthUser, OverviewStats } from "@/types";

interface SettingsClientProps {
  initialUser: AuthUser;
  overview: OverviewStats;
}

export function SettingsClient({ initialUser, overview }: SettingsClientProps) {
  const queryClient = useQueryClient();
  const isDemo = initialUser.email.endsWith("@demo.invalid");

  // Profile state
  const [currentUser, setCurrentUser] = useState<AuthUser>(initialUser);
  const [name, setName] = useState(initialUser.name ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Delete account state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);

    if (name.trim().length > 100) {
      setProfileError("Name must be 100 characters or fewer");
      return;
    }

    setProfileSaving(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim() || null }),
      });
      setCurrentUser(res.user);
      setName(res.user.name ?? "");
      setProfileSaved(true);
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success("Profile updated");
      setTimeout(() => setProfileSaved(false), 2000);
    } catch (err) {
      setProfileError(err instanceof ApiClientError ? err.message : "Unable to update profile");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPasswordError(null);

    if (!currentPassword || !newPassword) {
      setPasswordError("Enter your current and new password");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password must differ from your current password");
      return;
    }

    setPasswordSaving(true);
    try {
      await apiFetch("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch (err) {
      setPasswordError(err instanceof ApiClientError ? err.message : "Unable to change password");
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleDeleteSubmit(event: FormEvent) {
    event.preventDefault();
    setDeleteError(null);

    if (deleteConfirmText !== "DELETE") {
      setDeleteError('Type "DELETE" exactly to confirm');
      return;
    }
    if (!isDemo && !deletePassword) {
      setDeleteError("Enter your current password");
      return;
    }

    setDeleting(true);
    try {
      await apiFetch("/api/v1/auth/me", {
        method: "DELETE",
        body: JSON.stringify({
          confirmation: deleteConfirmText,
          password: deletePassword,
        }),
      });
      queryClient.clear();
      toast.success("Account deleted");
      window.location.replace("/");
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : "Unable to delete account");
      setDeleting(false);
    }
  }

  return (
    <div className="workspace min-h-screen bg-[#f2f0e9]">
      <Navbar user={currentUser} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 animate-content-enter">
        <div>
          <h1
            tabIndex={-1}
            id="workspace-title"
            className="text-[28px] font-semibold tracking-tight text-[#0b3048]"
          >
            Account settings
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Manage your profile, password, and workspace data.
          </p>
        </div>

        {/* Account summary strip */}
        <section
          aria-label="Account summary"
          className="grid grid-cols-2 divide-x divide-y divide-black/8 overflow-hidden rounded-2xl border border-black/8 bg-white lg:grid-cols-4 lg:divide-y-0"
        >
          <div className="px-5 py-4">
            <p className="text-xs text-[#737373]">Email</p>
            <p className="mt-1.5 truncate font-mono text-xs font-medium text-[#0b3048]" title={currentUser.email}>
              {isDemo ? "Demo workspace" : currentUser.email}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-[#737373]">Member since</p>
            <p className="mt-1.5 font-mono text-xs font-medium text-[#0b3048]">
              {currentUser.createdAt ? formatShortDate(currentUser.createdAt) : "—"}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-[#737373]">Total links</p>
            <p className="mt-1 font-mono text-lg font-medium text-[#0b3048] tabular-nums">
              {formatNumber(overview.totalUrls)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-[#737373]">Total visits</p>
            <p className="mt-1 font-mono text-lg font-medium text-[#0b3048] tabular-nums">
              {formatNumber(overview.totalVisits)}
            </p>
          </div>
        </section>

        {/* Profile section */}
        <section className="overflow-hidden rounded-2xl border border-black/8 bg-white">
          <div className="border-b border-black/8 px-6 py-4">
            <h2 className="text-base font-medium text-[#0b3048]">Profile</h2>
            <p className="mt-0.5 text-sm text-[#525252]">
              Update the display name shown in your workspace header.
            </p>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4 px-6 py-5" noValidate>
            {profileError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{profileError}</span>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="profile-name" className="block text-sm font-medium text-[#0b3048]">
                  Display name
                </label>
                <Input
                  id="profile-name"
                  type="text"
                  maxLength={100}
                  placeholder="Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="profile-email" className="block text-sm font-medium text-[#0b3048]">
                  Email address
                </label>
                <Input
                  id="profile-email"
                  type="email"
                  value={currentUser.email}
                  disabled
                  className="bg-[#fafafa] text-[#737373]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-black/6 pt-4">
              {profileSaved ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#246137]">
                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                  Saved
                </span>
              ) : null}
              <Button type="submit" size="sm" loading={profileSaving}>
                Save changes
              </Button>
            </div>
          </form>
        </section>

        {/* Password section */}
        <section className="overflow-hidden rounded-2xl border border-black/8 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 px-6 py-4">
            <div>
              <h2 className="text-base font-medium text-[#0b3048]">Password</h2>
              <p className="mt-0.5 text-sm text-[#525252]">
                Choose a strong password between 8 and 72 characters.
              </p>
            </div>
            {!isDemo ? (
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#525252] hover:text-[#0b3048]"
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Show
                  </>
                )}
              </button>
            ) : null}
          </div>

          {isDemo ? (
            <div className="px-6 py-5 text-sm text-[#525252]">
              Password changes are disabled for temporary demo workspaces. Create a regular account
              to manage sign-in credentials.
            </div>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 px-6 py-5" noValidate>
              {passwordError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{passwordError}</span>
                </div>
              ) : null}

              <div className="space-y-2 sm:max-w-sm">
                <label htmlFor="current-password" className="block text-sm font-medium text-[#0b3048]">
                  Current password
                </label>
                <Input
                  id="current-password"
                  type={showPasswords ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="new-password" className="block text-sm font-medium text-[#0b3048]">
                    New password
                  </label>
                  <Input
                    id="new-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="8–72 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="confirm-password" className="block text-sm font-medium text-[#0b3048]">
                    Confirm new password
                  </label>
                  <Input
                    id="confirm-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-black/6 pt-4">
                <Button type="submit" size="sm" loading={passwordSaving}>
                  Update password
                </Button>
              </div>
            </form>
          )}
        </section>

        {/* Danger Zone */}
        <section className="overflow-hidden rounded-2xl border border-[#b91c1c]/20 bg-white">
          <div className="flex flex-col justify-between gap-4 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-medium text-[#b91c1c]">Delete account</h2>
              <p className="mt-1 max-w-lg text-sm text-[#525252]">
                Permanently deletes your account, all{" "}
                <span className="font-mono text-xs font-medium text-[#0b3048] tabular-nums">
                  {formatNumber(overview.totalUrls)}
                </span>{" "}
                short links, and all recorded visit history. Shared links will stop working
                immediately.
              </p>
            </div>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setDeleteConfirmText("");
                setDeletePassword("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              Delete account
            </Button>
          </div>
        </section>
      </main>

      {deleteOpen ? (
        <Modal
          titleId="delete-account-title"
          busy={deleting}
          onClose={() => setDeleteOpen(false)}
        >
          <form
            onSubmit={handleDeleteSubmit}
            className="w-full rounded-2xl border border-black/8 bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.14)]"
            noValidate
          >
            <h2 id="delete-account-title" className="text-base font-medium text-[#0b3048]">
              Confirm account deletion
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#525252]">
              This action cannot be undone. Type{" "}
              <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs font-medium text-[#b91c1c]">
                DELETE
              </code>{" "}
              below{isDemo ? "" : " and enter your current password"} to continue.
            </p>

            <div className="mt-4 space-y-4">
              {deleteError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{deleteError}</span>
                </div>
              ) : null}

              <div className="space-y-2">
                <label htmlFor="delete-confirm" className="block text-sm font-medium text-[#0b3048]">
                  Confirmation
                </label>
                <Input
                  id="delete-confirm"
                  data-initial-focus
                  type="text"
                  autoComplete="off"
                  placeholder="DELETE"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                />
              </div>

              {!isDemo ? (
                <div className="space-y-2">
                  <label htmlFor="delete-password" className="block text-sm font-medium text-[#0b3048]">
                    Current password
                  </label>
                  <Input
                    id="delete-password"
                    type="password"
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={deleting}>
                Permanently delete
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
