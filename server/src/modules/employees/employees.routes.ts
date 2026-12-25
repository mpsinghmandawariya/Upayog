import bcrypt from "bcryptjs";
import { Request, Response, Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { ALL_PERMISSIONS } from "../../config/permissions";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { getRequestIp } from "../../types/request";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { buildPaginationMeta, paginationQuerySchema } from "../../utils/pagination";
import { buildSafeSearchRegex } from "../../utils/regex";
import { runInTransaction } from "../../utils/transaction";
import { AuditLogModel } from "../audit/auditLog.model";
import { recordAuditLog } from "../audit/audit.service";
import { normalizeMobile } from "../auth/auth.service";
import { UserModel } from "../auth/user.model";
import { BranchModel } from "../branches/branch.model";
import { RoleModel } from "../roles/role.model";
import { ATTENDANCE_STATUSES, EmployeeAttendanceModel } from "./attendance.model";
import { BusinessMemberModel } from "./businessMember.model";

const attendanceMarkSchema = z.object({
  memberId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(ATTENDANCE_STATUSES),
  checkInTime: z.string().trim().max(12).optional(),
  checkOutTime: z.string().trim().max(12).optional(),
  notes: z.string().trim().max(240).optional()
});

const permissionSet = new Set<string>(ALL_PERMISSIONS);

const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/),
  password: z.string().min(8).max(72).optional(),
  address: z.string().trim().max(300).optional(),
  designation: z.string().trim().min(2).max(80).default("Staff"),
  roleId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  branchIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).default([]),
  customPermissions: z.array(z.string()).default([]),
  deniedPermissions: z.array(z.string()).default([]),
  isSalesperson: z.boolean().default(false)
});

const updateEmployeeSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  address: z.string().trim().max(300).optional(),
  designation: z.string().trim().min(2).max(80).optional(),
  roleId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  branchIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
  customPermissions: z.array(z.string()).optional(),
  deniedPermissions: z.array(z.string()).optional(),
  isSalesperson: z.boolean().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional()
});

const employeeIdParamsSchema = z.object({
  employeeId: z.string().regex(/^[0-9a-fA-F]{24}$/)
});

const employeesRouter = Router();
employeesRouter.use(requireAuth, requireTenant);

employeesRouter.get(
  "/",
  requirePermission("employees:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const search = req.query.search ? String(req.query.search).trim() : "";

    const filter: Record<string, unknown> = {
      businessId: req.tenant!.businessId,
      isDeleted: false
    };
    if (search) {
      const pattern = buildSafeSearchRegex(search);
      filter.$or = [
        { displayName: pattern },
        { email: pattern },
        { mobile: pattern },
        { employeeCode: pattern }
      ];
    }

    const [total, employees] = await Promise.all([
      BusinessMemberModel.countDocuments(filter),
      BusinessMemberModel.find(filter)
        .populate("roleId", "name code permissions")
        .populate("branchIds", "name code")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Employees retrieved",
      { employees },
      buildPaginationMeta(page, limit, total)
    );
  })
);

employeesRouter.get(
  "/attendance",
  requirePermission("employees:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const rawDate = req.query.date ? String(req.query.date) : new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      throw new BadRequestError("Query parameter 'date' must be YYYY-MM-DD");
    }
    const monthPrefix = rawDate.slice(0, 7);

    const [employees, dayRows, monthRows] = await Promise.all([
      BusinessMemberModel.find({
        businessId: req.tenant!.businessId,
        status: "ACTIVE",
        isDeleted: false
      })
        .populate("roleId", "name code")
        .sort({ displayName: 1 }),
      EmployeeAttendanceModel.find({
        businessId: req.tenant!.businessId,
        dateKey: rawDate
      }),
      EmployeeAttendanceModel.find({
        businessId: req.tenant!.businessId,
        dateKey: { $regex: `^${monthPrefix}-` }
      })
    ]);

    const dayMap = new Map<string, (typeof dayRows)[number]>();
    for (const row of dayRows) {
      dayMap.set(row.memberId.toString(), row);
    }

    const monthStatsMap = new Map<
      string,
      { present: number; halfDay: number; absent: number; leave: number }
    >();
    for (const row of monthRows) {
      const id = row.memberId.toString();
      const curr = monthStatsMap.get(id) ?? { present: 0, halfDay: 0, absent: 0, leave: 0 };
      if (row.status === "PRESENT") curr.present += 1;
      else if (row.status === "HALF_DAY") curr.halfDay += 1;
      else if (row.status === "ABSENT") curr.absent += 1;
      else if (row.status === "LEAVE") curr.leave += 1;
      monthStatsMap.set(id, curr);
    }

    let present = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    let unmarked = 0;

    const records = employees.map((emp) => {
      const id = emp._id.toString();
      const att = dayMap.get(id) ?? null;
      if (!att) unmarked += 1;
      else if (att.status === "PRESENT") present += 1;
      else if (att.status === "HALF_DAY") halfDay += 1;
      else if (att.status === "ABSENT") absent += 1;
      else leave += 1;

      return {
        employee: emp,
        attendance: att,
        monthStats: monthStatsMap.get(id) ?? { present: 0, halfDay: 0, absent: 0, leave: 0 }
      };
    });

    return sendSuccess(res, 200, "Daily attendance retrieved", {
      dateKey: rawDate,
      summary: {
        totalEmployees: employees.length,
        present,
        halfDay,
        absent,
        leave,
        unmarked
      },
      records
    });
  })
);

employeesRouter.post(
  "/attendance",
  requirePermission("employees:manage"),
  validateRequest({ body: attendanceMarkSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof attendanceMarkSchema>;
    const dateKey = body.dateKey ?? new Date().toISOString().slice(0, 10);

    const member = await BusinessMemberModel.findOne({
      _id: body.memberId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!member) {
      throw new NotFoundError("Employee not found in this business");
    }

    const nowTime =
      body.checkInTime ??
      (body.status === "PRESENT" || body.status === "HALF_DAY"
        ? new Date().toTimeString().slice(0, 5)
        : undefined);

    const attendance = await EmployeeAttendanceModel.findOneAndUpdate(
      {
        businessId: req.tenant!.businessId,
        memberId: member._id,
        dateKey
      },
      {
        businessId: req.tenant!.businessId,
        memberId: member._id,
        userId: member.userId,
        dateKey,
        status: body.status,
        ...(nowTime ? { checkInTime: nowTime } : {}),
        ...(body.checkOutTime ? { checkOutTime: body.checkOutTime } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        markedByUserId: req.authUser!.id
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await recordAuditLog({
      organizationId: req.tenant!.organizationId,
      businessId: req.tenant!.businessId,
      actorUserId: req.authUser!.id,
      action: "ATTENDANCE_MARKED",
      resourceType: "EmployeeAttendance",
      resourceId: attendance._id.toString(),
      requestId: res.locals.requestId ? String(res.locals.requestId) : undefined,
      ipAddress: getRequestIp(req),
      metadata: { memberId: member._id.toString(), dateKey, status: body.status }
    });

    return sendSuccess(res, 200, "Attendance recorded", { attendance });
  })
);

employeesRouter.post(
  "/attendance/self-checkin",
  asyncHandler(async (req: Request, res: Response) => {
    const member = await BusinessMemberModel.findOne({
      businessId: req.tenant!.businessId,
      userId: req.authUser!.id,
      status: "ACTIVE",
      isDeleted: false
    });
    if (!member) {
      throw new NotFoundError("Active business membership not found");
    }

    const dateKey = new Date().toISOString().slice(0, 10);
    const checkInTime = new Date().toTimeString().slice(0, 5);

    const attendance = await EmployeeAttendanceModel.findOneAndUpdate(
      {
        businessId: req.tenant!.businessId,
        memberId: member._id,
        dateKey
      },
      {
        businessId: req.tenant!.businessId,
        memberId: member._id,
        userId: req.authUser!.id,
        dateKey,
        status: "PRESENT",
        checkInTime,
        markedByUserId: req.authUser!.id
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return sendSuccess(res, 200, "Checked in for today", { attendance });
  })
);

employeesRouter.get(
  "/activity",
  requirePermission("audit:read"),
  validateRequest({ query: paginationQuerySchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    const filter = { businessId: req.tenant!.businessId };
    const [total, logs] = await Promise.all([
      AuditLogModel.countDocuments(filter),
      AuditLogModel.find(filter)
        .populate("actorUserId", "fullName email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    return sendSuccess(
      res,
      200,
      "Employee activity logs retrieved",
      { logs },
      buildPaginationMeta(page, limit, total)
    );
  })
);

employeesRouter.post(
  "/",
  requirePermission("employees:manage"),
  validateRequest({ body: createEmployeeSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof createEmployeeSchema>;
    const normalizedMobile = normalizeMobile(body.mobile);
    const normalizedEmail = body.email.toLowerCase();

    const invalidCustom = [...body.customPermissions, ...body.deniedPermissions].filter(
      (p) => !permissionSet.has(p)
    );
    if (invalidCustom.length > 0) {
      throw new BadRequestError(`Invalid permission keys: ${invalidCustom.join(", ")}`);
    }

    const role = await RoleModel.findOne({
      _id: body.roleId,
      businessId: req.tenant!.businessId
    });
    if (!role) {
      throw new NotFoundError("Selected role does not exist in this business");
    }

    if (body.branchIds.length > 0) {
      const validBranchCount = await BranchModel.countDocuments({
        _id: { $in: body.branchIds },
        businessId: req.tenant!.businessId,
        isDeleted: false
      });
      if (validBranchCount !== body.branchIds.length) {
        throw new BadRequestError("One or more branch IDs do not belong to this business");
      }
    }

    const createdMember = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      let user = await UserModel.findOne({ email: normalizedEmail });

      if (!user) {
        if (!body.password) {
          throw new BadRequestError("Initial password is required when creating a new employee user");
        }
        const existingMobileUser = await UserModel.findOne({ mobile: normalizedMobile });
        if (existingMobileUser) {
          throw new ConflictError("Mobile number is already registered with another email");
        }
        const passwordHash = await bcrypt.hash(body.password, env.BCRYPT_ROUNDS);
        const [newUser] = await UserModel.create(
          [
            {
              fullName: body.fullName,
              email: normalizedEmail,
              mobile: normalizedMobile,
              passwordHash
            }
          ],
          opts
        );
        user = newUser ?? null;
      }

      if (!user) {
        throw new Error("Failed to resolve employee user");
      }

      const existingMember = await BusinessMemberModel.findOne({
        businessId: req.tenant!.businessId,
        userId: user._id,
        isDeleted: false
      });
      if (existingMember) {
        throw new ConflictError("This user is already a member of this business");
      }

      const memberCount = await BusinessMemberModel.countDocuments({
        businessId: req.tenant!.businessId
      });
      const employeeCode = `EMP-${String(memberCount + 1).padStart(3, "0")}`;

      const [member] = await BusinessMemberModel.create(
        [
          {
            businessId: req.tenant!.businessId,
            organizationId: req.tenant!.organizationId,
            userId: user._id,
            roleId: role._id,
            branchIds: body.branchIds,
            customPermissions: body.customPermissions,
            deniedPermissions: body.deniedPermissions,
            employeeCode,
            displayName: body.fullName,
            mobile: normalizedMobile,
            email: normalizedEmail,
            address: body.address,
            designation: body.designation,
            isSalesperson: body.isSalesperson,
            status: "ACTIVE"
          }
        ],
        opts
      );

      if (!member) {
        throw new Error("Failed to create employee membership");
      }

      await recordAuditLog({
        organizationId: req.tenant!.organizationId,
        businessId: req.tenant!.businessId,
        actorUserId: req.authUser!.id,
        action: "EMPLOYEE_ADDED",
        resourceType: "BusinessMember",
        resourceId: member._id.toString(),
        requestId: res.locals.requestId ? String(res.locals.requestId) : undefined,
        ipAddress: getRequestIp(req),
        metadata: { employeeCode, roleCode: role.code },
        session
      });

      return member;
    });

    return sendSuccess(res, 201, "Employee added successfully", { employee: createdMember });
  })
);

employeesRouter.patch(
  "/:employeeId",
  requirePermission("employees:manage"),
  validateRequest({ params: employeeIdParamsSchema, body: updateEmployeeSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const member = await BusinessMemberModel.findOne({
      _id: req.params.employeeId,
      businessId: req.tenant!.businessId,
      isDeleted: false
    });
    if (!member) {
      throw new NotFoundError("Employee not found in this business");
    }

    const body = req.body as z.infer<typeof updateEmployeeSchema>;

    const invalidPerms = [
      ...(body.customPermissions ?? []),
      ...(body.deniedPermissions ?? [])
    ].filter((p) => !permissionSet.has(p));
    if (invalidPerms.length > 0) {
      throw new BadRequestError(`Invalid permission keys: ${invalidPerms.join(", ")}`);
    }

    if (body.roleId) {
      const role = await RoleModel.findOne({
        _id: body.roleId,
        businessId: req.tenant!.businessId
      });
      if (!role) {
        throw new NotFoundError("Role not found in this business");
      }
      member.roleId = role._id;
    }

    if (body.branchIds) {
      const count = await BranchModel.countDocuments({
        _id: { $in: body.branchIds },
        businessId: req.tenant!.businessId,
        isDeleted: false
      });
      if (count !== body.branchIds.length) {
        throw new BadRequestError("Invalid branch assignment");
      }
    }

    Object.assign(member, body);
    await member.save();

    await recordAuditLog({
      organizationId: req.tenant!.organizationId,
      businessId: req.tenant!.businessId,
      actorUserId: req.authUser!.id,
      action: "EMPLOYEE_UPDATED",
      resourceType: "BusinessMember",
      resourceId: member._id.toString(),
      requestId: res.locals.requestId ? String(res.locals.requestId) : undefined,
      ipAddress: getRequestIp(req),
      metadata: { status: member.status }
    });

    return sendSuccess(res, 200, "Employee updated", { employee: member });
  })
);

export { employeesRouter };
