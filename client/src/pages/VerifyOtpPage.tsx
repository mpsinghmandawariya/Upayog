import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { authService } from "@/services/authService";
import { parseFormErrorState, type FormErrorState } from "@/utils/formErrors";

interface OtpState {
  mobile?: string;
  email?: string;
  devMobileOtp?: string;
  devEmailOtp?: string;
}

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const state = (location.state as OtpState | null) ?? {};

  const [target, setTarget] = useState(state.mobile || user?.mobile || "");
  const [channel, setChannel] = useState<"MOBILE_OTP" | "EMAIL_VERIFY">("MOBILE_OTP");
  const [otp, setOtp] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>(state.devMobileOtp);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<FormErrorState | null>(null);

  const handleSendOtp = async () => {
    if (!target.trim()) {
      setFormError({
        summary: "Enter your mobile number or email before requesting a code.",
        details: [{ field: "target", message: "Contact target is required" }],
        fieldErrors: { target: "Enter mobile number or email first" }
      });
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const res = await authService.sendOtp({ target, channel });
      setDevCode(res.devOtpCode);
      toast.success("Verification code generated", {
        description: res.deliveryChannelStatus
      });
    } catch (err) {
      const parsed = parseFormErrorState(err);
      setFormError(parsed);
      toast.error(parsed.summary);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!target.trim()) errs.target = "Mobile number or email is required";
    if (!/^\d{6}$/.test(otp.trim())) errs.otp = "Enter a valid 6-digit OTP code";
    if (Object.keys(errs).length > 0) {
      setFormError({
        summary: Object.values(errs).join(" • "),
        details: Object.entries(errs).map(([field, message]) => ({ field, message })),
        fieldErrors: errs
      });
      return;
    }

    setFormError(null);
    setBusy(true);
    try {
      const updatedUser = await authService.verifyOtp({ target, channel, otp });
      setUser(updatedUser);
      toast.success(`${channel === "MOBILE_OTP" ? "Mobile" : "Email"} verified successfully!`);
      navigate("/onboarding");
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
          <CardTitle className="flex items-center gap-2 text-xl">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Verify Mobile / Email OTP
          </CardTitle>
          <CardDescription>
            Verify your contact details or continue directly to create your organization.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {devCode ? (
            <Alert variant="warning">
              <AlertTitle>Local Development OTP Adapter</AlertTitle>
              <AlertDescription>
                No external SMS/SMTP provider configured in local dev. Generated OTP:{" "}
                <strong className="font-mono">{devCode}</strong>
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={channel === "MOBILE_OTP" ? "default" : "outline"}
              onClick={() => {
                setChannel("MOBILE_OTP");
                setTarget(state.mobile || user?.mobile || "");
                setDevCode(state.devMobileOtp);
                setFormError(null);
              }}
            >
              Mobile OTP
            </Button>
            <Button
              type="button"
              size="sm"
              variant={channel === "EMAIL_VERIFY" ? "default" : "outline"}
              onClick={() => {
                setChannel("EMAIL_VERIFY");
                setTarget(state.email || user?.email || "");
                setDevCode(state.devEmailOtp);
                setFormError(null);
              }}
            >
              Email Verify
            </Button>
          </div>

          <form onSubmit={handleVerify} noValidate className="space-y-4">
            <FormErrorBanner error={formError} titleEn="Verification issue" />

            <div className="space-y-1.5">
              <Label>{channel === "MOBILE_OTP" ? "Mobile Number" : "Email Address"}</Label>
              <div className="flex gap-2">
                <Input
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  aria-invalid={Boolean(formError?.fieldErrors.target)}
                />
                <Button type="button" variant="outline" onClick={() => void handleSendOtp()} disabled={busy}>
                  Send Code
                </Button>
              </div>
              <FieldError message={formError?.fieldErrors.target} />
            </div>

            <div className="space-y-1.5">
              <Label>6-Digit Verification Code</Label>
              <Input
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                maxLength={6}
                aria-invalid={Boolean(formError?.fieldErrors.otp)}
                className="font-mono tracking-widest"
              />
              <FieldError message={formError?.fieldErrors.otp} />
            </div>

            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Verifying..." : "Verify & Continue"}
              </Button>
              <Button type="button" variant="ghost" onClick={() => navigate("/onboarding")}>
                Skip to Business Onboarding
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
