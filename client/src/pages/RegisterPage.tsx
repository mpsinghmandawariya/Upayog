import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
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

const registerFormSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required"),
    mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid 10-15 digit mobile number"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string().min(1, "Confirm your password")
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"]
  });

type RegisterValues = z.infer<typeof registerFormSchema>;

export function RegisterPage() {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<FormErrorState | null>(null);
  const { register: registerAccount } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<RegisterValues>({ resolver: zodResolver(registerFormSchema) });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await registerAccount(values);
      toast.success(
        t("Account created! Verify OTP or setup your first shop.", "खाता बन गया! अब OTP या दुकान जोड़ें।")
      );
      navigate("/verify-otp", {
        state: {
          mobile: res.user.mobile,
          email: res.user.email,
          devMobileOtp: res.verification?.mobileOtp?.devOtpCode,
          devEmailOtp: res.verification?.emailVerification?.devOtpCode
        }
      });
    } catch (err) {
      const parsed = applyServerErrorsToForm(err, setError, [
        "fullName",
        "mobile",
        "email",
        "password",
        "confirmPassword"
      ]);
      setFormError(parsed);
      toast.error(parsed.summary);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center justify-center py-6">
      <Card className="w-full rounded-3xl border shadow-sm">
        <CardHeader className="space-y-1.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
            <UserPlus className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold">
            {t("Create your Upayog account", "अपना उपयोग खाता बनाएं")}
          </CardTitle>
          <CardDescription>
            {t(
              "Register once to manage cloth, grocery, jewellery, gold loans & rentals.",
              "एक बार रजिस्टर करें और अपनी सभी दुकानें व किराए संभालें।"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormErrorBanner
              error={formError}
              titleEn="Registration incomplete"
              titleHi="रजिस्ट्रेशन पूरा नहीं हो सका"
            />

            <div className="space-y-1.5">
              <Label htmlFor="fullName" className="text-sm font-semibold">
                {t("Your Name", "आपका पूरा नाम")}
              </Label>
              <Input
                id="fullName"
                aria-invalid={Boolean(errors.fullName)}
                className={`h-12 rounded-xl text-base ${errors.fullName ? "border-destructive" : ""}`}
                placeholder="Rajesh Sharma"
                {...register("fullName")}
              />
              <FieldError message={errors.fullName?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mobile" className="text-sm font-semibold">
                {t("Mobile Number", "मोबाइल नंबर")}
              </Label>
              <Input
                id="mobile"
                aria-invalid={Boolean(errors.mobile)}
                className={`h-12 rounded-xl text-base ${errors.mobile ? "border-destructive" : ""}`}
                placeholder="9876543210"
                {...register("mobile")}
              />
              <FieldError message={errors.mobile?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">
                {t("Email Address", "ईमेल पता")}
              </Label>
              <Input
                id="email"
                type="email"
                aria-invalid={Boolean(errors.email)}
                className={`h-12 rounded-xl text-base ${errors.email ? "border-destructive" : ""}`}
                placeholder="rajesh@business.in"
                {...register("email")}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm font-semibold">
                {t("Create Password", "पासवर्ड बनाएं")}
              </Label>
              <Input
                id="password"
                type="password"
                aria-invalid={Boolean(errors.password)}
                className={`h-12 rounded-xl text-base ${errors.password ? "border-destructive" : ""}`}
                placeholder={t("Min 8 chars with letter & number", "कम से कम 8 अक्षर और नंबर")}
                {...register("password")}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword" className="text-sm font-semibold">
                {t("Confirm Password", "पासवर्ड दोबारा लिखें")}
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                aria-invalid={Boolean(errors.confirmPassword)}
                className={`h-12 rounded-xl text-base ${errors.confirmPassword ? "border-destructive" : ""}`}
                placeholder={t("Re-enter password", "पासवर्ड दोबारा लिखें")}
                {...register("confirmPassword")}
              />
              <FieldError message={errors.confirmPassword?.message} />
            </div>

            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-semibold" disabled={submitting}>
              {submitting ? t("Creating account...", "खाता बन रहा है...") : t("Continue", "आगे बढ़ें")}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {t("Already have an account?", "पहले से खाता है?")}{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              {t("Sign in", "लॉगिन करें")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
