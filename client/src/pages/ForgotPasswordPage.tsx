import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/services/authService";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<FormErrorState | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (identifier.trim().length < 3) {
      setFormError({
        summary: "Please enter a registered email address or mobile number.",
        details: [{ field: "identifier", message: "Minimum 3 characters required" }],
        fieldErrors: { identifier: "Enter your registered email or mobile number" }
      });
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const res = await authService.forgotPassword(identifier);
      toast.success("Password reset code generated");
      navigate("/reset-password", {
        state: { identifier: res.target || identifier, devOtpCode: res.devOtpCode }
      });
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setFormError(parsed);
      toast.error(parsed.summary);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center py-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Recover Password
          </CardTitle>
          <CardDescription>Enter your registered email or mobile number.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormErrorBanner error={formError} titleEn="Unable to send reset code" />
            <div className="space-y-1.5">
              <Label>Email or Mobile</Label>
              <Input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="rajesh@business.in"
                aria-invalid={Boolean(formError?.fieldErrors.identifier)}
              />
              <FieldError message={formError?.fieldErrors.identifier} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Sending code..." : "Send Reset Code"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Remembered it?{" "}
            <Link to="/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
