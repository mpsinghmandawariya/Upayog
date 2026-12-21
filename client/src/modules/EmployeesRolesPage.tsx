import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Clock, Plus, Shield, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { OdooControlPanel } from "@/components/common/OdooControlPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { extractApiError } from "@/services/apiClient";
import { workspaceService, type EmployeeRecord, type RoleRecord } from "@/services/workspaceService";
import { getBusinessLane } from "@/utils/accessControl";
import { formatDateTime } from "@/utils/formatters";

type AttendanceRow = Awaited<ReturnType<typeof workspaceService.getAttendance>>["records"][number];

export function EmployeesRolesPage() {
  const { activeBusinessId, activeBusinessDetails, hasPermission } = useAuth();
  const { t } = useLanguage();
  const lane = getBusinessLane(activeBusinessDetails?.business.businessType);
  const branches = activeBusinessDetails?.branches ?? [];
  const canManageTeam = hasPermission("employees:manage");

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [attendanceSummary, setAttendanceSummary] = useState({
    totalEmployees: 0,
    present: 0,
    halfDay: 0,
    absent: 0,
    leave: 0,
    unmarked: 0
  });
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [logs, setLogs] = useState<
    Array<{ _id: string; action: string; resourceType: string; createdAt: string; actorUserId?: { fullName: string; email: string } }>
  >([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    designation: lane === "RENTAL" ? "Caretaker" : lane === "GOLD_LOAN" ? "Loan Officer" : "Staff",
    roleId: "",
    branchId: branches[0]?.id ?? branches[0]?._id ?? "",
    isSalesperson: lane === "SHOP" || lane === "JEWELLERY"
  });

  const relevantRoles = useMemo(() => {
    if (lane === "RENTAL" || lane === "GOLD_LOAN") {
      return roles.filter(
        (r) => !["MERCHANT", "INVENTORY_MANAGER", "SALESPERSON"].includes(r.code)
      );
    }
    return roles;
  }, [roles, lane]);

  const loadAttendance = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const att = await workspaceService.getAttendance(selectedDate);
      setAttendanceSummary(att.summary);
      setAttendanceRows(att.records);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId, selectedDate]);

  const loadData = useCallback(async () => {
    if (!activeBusinessId) return;
    try {
      const [emps, rls] = await Promise.all([
        workspaceService.listEmployees(),
        workspaceService.listRoles()
      ]);
      setEmployees(emps);
      setRoles(rls);
      if (!form.roleId && rls.length > 0) {
        const preferred =
          lane === "RENTAL" || lane === "GOLD_LOAN"
            ? rls.find((r) => r.code === "MANAGER") ?? rls.find((r) => r.code === "STAFF") ?? rls[0]
            : rls.find((r) => r.code === "MERCHANT") ?? rls[0];
        if (preferred) setForm((prev) => ({ ...prev, roleId: preferred._id }));
      }
      workspaceService.listActivityLogs().then(setLogs).catch(() => {});
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  }, [activeBusinessId, form.roleId, lane]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  const handleMarkAttendance = async (
    memberId: string,
    status: "PRESENT" | "HALF_DAY" | "ABSENT" | "LEAVE"
  ) => {
    try {
      await workspaceService.markAttendance({
        memberId,
        dateKey: selectedDate,
        status
      });
      toast.success(
        status === "PRESENT"
          ? t("Marked Present ✓", "उपस्थित दर्ज ✓")
          : status === "HALF_DAY"
            ? t("Marked Half-Day", "आधा दिन दर्ज")
            : t("Marked Absent", "अनुपस्थित दर्ज")
      );
      void loadAttendance();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleSelfCheckIn = async () => {
    try {
      await workspaceService.selfCheckInAttendance();
      toast.success(t("Your attendance marked Present!", "आपकी हाज़िरी लग गई!"));
      void loadAttendance();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await workspaceService.createEmployee({
        fullName: form.fullName,
        email: form.email,
        mobile: form.mobile,
        password: form.password || undefined,
        designation: form.designation,
        roleId: form.roleId,
        branchIds: form.branchId ? [form.branchId] : [],
        isSalesperson: form.isSalesperson
      });
      setOpen(false);
      setForm((p) => ({ ...p, fullName: "", email: "", mobile: "", password: "" }));
      toast.success(t("Staff member added!", "कर्मचारी जुड़ गया!"));
      void Promise.all([loadData(), loadAttendance()]);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const toggleStatus = async (emp: EmployeeRecord) => {
    try {
      const nextStatus = emp.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
      await workspaceService.updateEmployee(emp._id, { status: nextStatus });
      toast.success(
        nextStatus === "ACTIVE" ? t("Staff active", "स्टाफ चालू हुआ") : t("Staff paused", "स्टाफ रोका गया")
      );
      void Promise.all([loadData(), loadAttendance()]);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="space-y-5">
      <OdooControlPanel
        title={t("Staff Attendance & Roles", "स्टाफ हाज़िरी और रोल")}
        subtitle={t(
          "1-tap daily attendance (Present / Half-Day / Absent) & role-based staff logins.",
          "एक क्लिक में रोज़ की हाज़िरी लगाएं और हर कर्मचारी को अलग अधिकार दें।"
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl border-emerald-300 bg-emerald-50 font-semibold text-emerald-800 hover:bg-emerald-100"
              onClick={() => void handleSelfCheckIn()}
            >
              <Check className="mr-1.5 h-4 w-4" />
              {t("Mark Myself Present", "मेरी हाज़िरी लगाएं")}
            </Button>
            {canManageTeam ? (
              <Button type="button" size="sm" className="h-9 rounded-xl px-4 font-semibold" onClick={() => setOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t("New Staff", "स्टाफ जोड़ें")}
              </Button>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue="attendance" className="space-y-4">
        <TabsList className="grid h-11 w-full max-w-lg grid-cols-4 rounded-full p-1">
          <TabsTrigger value="attendance" className="rounded-full text-xs font-semibold">
            {t("Attendance", "हाज़िरी")}
          </TabsTrigger>
          <TabsTrigger value="employees" className="rounded-full text-xs font-semibold">
            {t("Team", "स्टाफ")} ({employees.length})
          </TabsTrigger>
          <TabsTrigger value="roles" className="rounded-full text-xs font-semibold">
            {t("Roles", "रोल")}
          </TabsTrigger>
          <TabsTrigger value="activity" className="rounded-full text-xs font-semibold">
            {t("Logs", "लॉग्स")}
          </TabsTrigger>
        </TabsList>

        {/* Daily Attendance Portal */}
        <TabsContent value="attendance" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3.5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              <Label className="text-sm font-bold">{t("Date", "तारीख")}:</Label>
              <Input
                type="date"
                className="h-10 w-44 rounded-xl font-medium"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                {t("Present", "हाज़िर")}: {attendanceSummary.present}
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                {t("Half", "आधा")}: {attendanceSummary.halfDay}
              </span>
              <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800">
                {t("Absent", "अनुपस्थित")}: {attendanceSummary.absent}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {attendanceRows.map(({ employee, attendance, monthStats }) => {
              const currentStatus = attendance?.status;
              return (
                <Card
                  key={employee._id}
                  className={`overflow-hidden rounded-3xl border-2 transition-all ${
                    currentStatus === "PRESENT"
                      ? "border-emerald-300 bg-emerald-50/40"
                      : currentStatus === "HALF_DAY"
                        ? "border-amber-300 bg-amber-50/40"
                        : currentStatus === "ABSENT"
                          ? "border-rose-300 bg-rose-50/40"
                          : "border-border bg-card"
                  }`}
                >
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{employee.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {employee.roleId?.name ?? "Staff"} • {employee.designation}
                        </p>
                      </div>
                      <Badge variant="outline" className="rounded-full bg-background text-[11px]">
                        {t("Month", "महीना")}: {monthStats.present}P {monthStats.halfDay > 0 ? `${monthStats.halfDay}H` : ""}
                      </Badge>
                    </div>

                    {attendance?.checkInTime ? (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <Clock className="h-3.5 w-3.5" />
                        {t("In at", "आने का समय")}: {attendance.checkInTime}
                      </p>
                    ) : null}

                    {canManageTeam ? (
                      <div className="grid grid-cols-3 gap-2 border-t pt-2.5">
                        <button
                          type="button"
                          onClick={() => void handleMarkAttendance(employee._id, "PRESENT")}
                          className={`h-10 rounded-xl text-xs font-bold transition ${
                            currentStatus === "PRESENT"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "border bg-background hover:bg-emerald-50"
                          }`}
                        >
                          {t("Present", "हाज़िर")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMarkAttendance(employee._id, "HALF_DAY")}
                          className={`h-10 rounded-xl text-xs font-bold transition ${
                            currentStatus === "HALF_DAY"
                              ? "bg-amber-500 text-white shadow-xs"
                              : "border bg-background hover:bg-amber-50"
                          }`}
                        >
                          {t("Half Day", "आधा दिन")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMarkAttendance(employee._id, "ABSENT")}
                          className={`h-10 rounded-xl text-xs font-bold transition ${
                            currentStatus === "ABSENT"
                              ? "bg-rose-600 text-white shadow-xs"
                              : "border bg-background hover:bg-rose-50"
                          }`}
                        >
                          {t("Absent", "गैरहाज़िर")}
                        </button>
                      </div>
                    ) : (
                      <div className="border-t pt-2 text-xs font-semibold text-muted-foreground">
                        {currentStatus ?? t("Not marked yet", "अभी दर्ज नहीं")}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="employees" className="space-y-3">
          {employees.length === 0 ? (
            <Card className="rounded-2xl border p-8 text-center text-sm text-muted-foreground">
              {t("No staff added yet.", "अभी कोई स्टाफ नहीं जुड़ा है।")}
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {employees.map((e) => (
                <Card key={e._id} className="rounded-2xl border">
                  <CardContent className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold">{e.displayName}</p>
                        <p className="text-xs text-muted-foreground">{e.email} • {e.mobile}</p>
                      </div>
                      <Badge variant={e.status === "ACTIVE" ? "success" : "destructive"} className="rounded-full">
                        {e.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{e.roleId?.name ?? "Staff"}</Badge>
                        <span className="text-muted-foreground">{e.designation}</span>
                      </div>
                      {canManageTeam && e.roleId?.code !== "BUSINESS_OWNER" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl gap-1"
                          onClick={() => void toggleStatus(e)}
                        >
                          {e.status === "ACTIVE" ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-destructive" />
                              {t("Pause", "रोकें")}
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              {t("Activate", "चालू करें")}
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="roles">
          <div className="grid gap-4 md:grid-cols-2">
            {relevantRoles.map((role) => (
              <Card key={role._id} className="rounded-2xl border">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" />
                      {role.name}
                    </span>
                    <Badge variant="outline" className="text-xs">{role.code}</Badge>
                  </CardTitle>
                  <CardDescription className="text-xs">{role.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1">
                  {role.permissions.slice(0, 6).map((p) => (
                    <Badge key={p} variant="secondary" className="text-[10px]">
                      {p}
                    </Badge>
                  ))}
                  {role.permissions.length > 6 ? (
                    <Badge variant="outline" className="text-[10px]">
                      +{role.permissions.length - 6} more
                    </Badge>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="activity" className="space-y-2">
          {logs.map((l) => (
            <Card key={l._id} className="rounded-2xl border">
              <CardContent className="flex items-center justify-between p-3.5 text-xs">
                <div>
                  <p className="font-semibold">{l.actorUserId?.fullName ?? "User"}</p>
                  <p className="text-muted-foreground">{formatDateTime(l.createdAt)}</p>
                </div>
                <div className="text-right">
                  <Badge variant="outline">{l.action}</Badge>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{l.resourceType}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("Add Staff Member", "नया स्टाफ जोड़ें")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddEmployee} className="space-y-3">
            <div className="space-y-1">
              <Label className="font-semibold">{t("Name *", "नाम *")}</Label>
              <Input
                className="h-11 rounded-xl"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Email *", "ईमेल *")}</Label>
                <Input
                  type="email"
                  className="h-11 rounded-xl"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{t("Mobile *", "मोबाइल *")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Password", "पासवर्ड")}</Label>
                <Input
                  type="password"
                  className="h-11 rounded-xl"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={t("Min 8 chars", "कम से कम 8 अक्षर")}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("Role *", "रोल चुनें *")}</Label>
                <Select value={form.roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {relevantRoles.map((r) => (
                      <SelectItem key={r._id} value={r._id}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("Job Title", "पद")}</Label>
                <Input
                  className="h-11 rounded-xl"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("Branch", "ब्रांच")}</Label>
                <Select value={form.branchId} onValueChange={(v) => setForm({ ...form, branchId: v })}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id ?? b._id ?? ""} value={b.id ?? b._id ?? ""}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {lane === "SHOP" || lane === "JEWELLERY" ? (
              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="salespersonFlag"
                  checked={form.isSalesperson}
                  onCheckedChange={(v) => setForm({ ...form, isSalesperson: Boolean(v) })}
                />
                <Label htmlFor="salespersonFlag" className="text-xs">
                  {t("Can create bills / sales", "बिल बनाने की अनुमति दें")}
                </Label>
              </div>
            ) : null}
            <Button type="submit" className="h-12 w-full rounded-2xl text-base font-bold">
              {t("Add Staff Member", "स्टाफ जोड़ें")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
