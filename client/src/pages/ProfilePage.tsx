import { useEffect, useState } from "react";
import { KeyRound, Laptop, ShieldCheck, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { extractApiError } from "@/services/apiClient";
import { authService, type SessionRecord } from "@/services/authService";
import { formatDateTime } from "@/utils/formatters";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [busy, setBusy] = useState(false);
  const [profileError, setProfileError] = useState<FormErrorState | null>(null);
  const [passwordError, setPasswordError] = useState<FormErrorState | null>(null);

  const loadSessions = () => {
    authService.listSessions().then(setSessions).catch(() => {});
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setProfileError({
        summary: "Full name must be at least 2 characters.",
        details: [{ field: "fullName", message: "Enter your full name (minimum 2 characters)" }],
        fieldErrors: { fullName: "Enter your full name (minimum 2 characters)" }
      });
      return;
    }
    setProfileError(null);
    setBusy(true);
    try {
      const updated = await authService.updateProfile({ fullName });
      setUser(updated);
      toast.success("Profile updated");
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setProfileError(parsed);
      toast.error(parsed.summary);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!passwords.currentPassword) errs.currentPassword = "Enter your current password";
    if (passwords.newPassword.length < 8) {
      errs.newPassword = "New password must be at least 8 characters";
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      errs.confirmPassword = "Confirm password does not match";
    }
    if (Object.keys(errs).length > 0) {
      setPasswordError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }

    setPasswordError(null);
    setBusy(true);
    try {
      await authService.changePassword(passwords);
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password updated");
      loadSessions();
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setPasswordError(parsed);
      toast.error(parsed.summary);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (sessionId: string) => {
    try {
      await authService.revokeSession(sessionId);
      toast.success("Session revoked");
      loadSessions();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Security"
        description="Manage your Upayog account profile, verification status, password, and active login sessions."
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" />
              Account Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveProfile} noValidate className="space-y-3">
              <FormErrorBanner error={profileError} titleEn="Could not update profile" />
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-invalid={Boolean(profileError?.fieldErrors.fullName)}
                />
                <FieldError message={profileError?.fieldErrors.fullName} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium">{user?.email}</p>
                  <Badge variant={user?.isEmailVerified ? "success" : "warning"} className="mt-1">
                    {user?.isEmailVerified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Mobile</p>
                  <p className="font-medium">{user?.mobile}</p>
                  <Badge variant={user?.isMobileVerified ? "success" : "warning"} className="mt-1">
                    {user?.isMobileVerified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
              </div>
              <Button type="submit" disabled={busy}>
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              Change Password
            </CardTitle>
            <CardDescription>Changing password revokes existing sessions across devices.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} noValidate className="space-y-3">
              <FormErrorBanner error={passwordError} titleEn="Could not update password" />
              <div className="space-y-1">
                <Label>Current Password</Label>
                <Input
                  type="password"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  aria-invalid={Boolean(passwordError?.fieldErrors.currentPassword)}
                />
                <FieldError message={passwordError?.fieldErrors.currentPassword} />
              </div>
              <div className="space-y-1">
                <Label>New Password</Label>
                <Input
                  type="password"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  aria-invalid={Boolean(passwordError?.fieldErrors.newPassword)}
                />
                <FieldError message={passwordError?.fieldErrors.newPassword} />
              </div>
              <div className="space-y-1">
                <Label>Confirm New Password</Label>
                <Input
                  type="password"
                  value={passwords.confirmPassword}
                  onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                  aria-invalid={Boolean(passwordError?.fieldErrors.confirmPassword)}
                />
                <FieldError message={passwordError?.fieldErrors.confirmPassword} />
              </div>
              <Button type="submit" disabled={busy}>
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Active Sessions ({sessions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <Laptop className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="max-w-md truncate text-sm font-medium">{s.userAgent}</p>
                  <p className="text-xs text-muted-foreground">
                    IP: {s.ipAddress} • Created: {formatDateTime(s.createdAt)}
                  </p>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleRevoke(s.id)} className="gap-1.5">
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                Revoke
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
