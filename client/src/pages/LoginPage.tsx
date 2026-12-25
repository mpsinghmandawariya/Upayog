import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, FormErrorBanner } from "@/components/common/FormFeedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { applyServerErrorsToForm, type FormErrorState } from "@/utils/formErrors";

const loginFormSchema = z.object({
  identifier: z.string().trim().min(3, "Enter phone number or email"),
  password: z.string().min(1, "Enter your password")
});

type LoginValues = z.infer<typeof loginFormSchema>;

export function LoginPage() {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<FormErrorState | null>(null);
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<LoginValues>({ resolver: zodResolver(loginFormSchema) });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    setSubmitting(true);
    try {
      await login(values.identifier, values.password);
      toast.success(t("Welcome back!", "वापसी पर स्वागत है!"));
      navigate("/app");
    } catch (err) {
      const parsed = applyServerErrorsToForm(err, setError, ["identifier", "password"]);
      setFormError(parsed);
      toast.error(parsed.summary);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[72vh] max-w-md items-center justify-center py-6">
      <Card className="w-full rounded-3xl border shadow-sm">
        <CardHeader className="space-y-1.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
            <LogIn className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold">
            {t("Sign in to Upayog", "उपयोग में लॉगिन करें")}
          </CardTitle>
          <CardDescription>
            {t(
              "One login for all your shops, bills, gold loans, and rental properties.",
              "अपनी सभी दुकानों, बिल, गोल्ड लोन और किराए के लिए एक लॉगिन।"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormErrorBanner
              error={formError}
              titleEn="Could not sign in"
              titleHi="लॉगिन नहीं हो सका"
            />

            <div className="space-y-1.5">
              <Label htmlFor="identifier" className="text-sm font-semibold">
                {t("Mobile Number or Email", "मोबाइल नंबर या ईमेल")}
              </Label>
              <Input
                id="identifier"
                aria-invalid={Boolean(errors.identifier)}
                className={`h-12 rounded-xl text-base ${errors.identifier ? "border-destructive ring-destructive/20" : ""}`}
                placeholder="9876543210 or rajesh@shop.in"
                {...register("identifier")}
              />
              <FieldError message={errors.identifier?.message} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-semibold">
                  {t("Password", "पासवर्ड")}
                </Label>
                <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                  {t("Forgot password?", "पासवर्ड भूल गए?")}
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                aria-invalid={Boolean(errors.password)}
                className={`h-12 rounded-xl text-base ${errors.password ? "border-destructive ring-destructive/20" : ""}`}
                placeholder="••••••••"
                {...register("password")}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-semibold" disabled={submitting}>
              {submitting ? t("Signing in...", "लॉगिन हो रहा है...") : t("Sign In", "लॉगिन करें")}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t("New to Upayog?", "पहली बार आए हैं?")}{" "}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              {t("Create Free Account", "मुफ्त खाता बनाएं")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
