import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractApiError } from "@/services/apiClient";
import { authService } from "@/services/authService";

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as { identifier?: string; devOtpCode?: string } | null) ?? {};

  const [identifier, setIdentifier] = useState(state.identifier ?? "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authService.resetPassword({ identifier, otp, newPassword, confirmPassword });
      toast.success("Password reset successfully! Please sign in.");
      navigate("/login");
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center py-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-primary" />
            Set New Password
          </CardTitle>
          <CardDescription>Enter the 6-digit recovery code and your new password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state.devOtpCode ? (
            <Alert variant="warning">
              <AlertTitle>Dev Reset OTP</AlertTitle>
              <AlertDescription className="font-mono">{state.devOtpCode}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleReset} className="space-y-3">
            <div className="space-y-1">
              <Label>Email or Mobile</Label>
              <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>6-Digit Code</Label>
              <Input value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} required />
            </div>
            <div className="space-y-1">
              <Label>New Password</Label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Confirm Password</Label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Resetting..." : "Reset Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
