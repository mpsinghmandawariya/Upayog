import { Request, Response, Router } from "express";
import { z } from "zod";
import { ALL_PERMISSIONS } from "../../config/permissions";
import { requireAuth } from "../../middleware/auth";
import { requirePermission, requireTenant } from "../../middleware/tenant";
import { validateRequest } from "../../middleware/validateRequest";
import { sendSuccess } from "../../utils/apiResponse";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/appError";
import { asyncHandler } from "../../utils/asyncHandler";
import { RoleModel } from "./role.model";

const permissionSet = new Set<string>(ALL_PERMISSIONS);

const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(40).toUpperCase().regex(/^[A-Z0-9_]+$/),
  description: z.string().trim().max(300).default(""),
  permissions: z.array(z.string()).min(1)
});

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(z.string()).min(1).optional()
});

const roleIdParamsSchema = z.object({
  roleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid roleId")
});

const rolesRouter = Router();
rolesRouter.use(requireAuth, requireTenant);

rolesRouter.get(
  "/",
  requirePermission("employees:read"),
  asyncHandler(async (req: Request, res: Response) => {
    const roles = await RoleModel.find({ businessId: req.tenant!.businessId }).sort({
      isSystem: -1,
      name: 1
    });
    return sendSuccess(res, 200, "Roles retrieved", { roles });
  })
);

rolesRouter.post(
  "/",
  requirePermission("roles:manage"),
  validateRequest({ body: createRoleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const invalid = (req.body.permissions as string[]).filter((p) => !permissionSet.has(p));
    if (invalid.length > 0) {
      throw new BadRequestError(`Invalid permission keys: ${invalid.join(", ")}`);
    }

    const exists = await RoleModel.findOne({
      businessId: req.tenant!.businessId,
      code: req.body.code
    });
    if (exists) {
      throw new ConflictError(`Role code '${req.body.code}' already exists`);
    }

    const role = await RoleModel.create({
      businessId: req.tenant!.businessId,
      name: req.body.name,
      code: req.body.code,
      description: req.body.description,
      isSystem: false,
      permissions: req.body.permissions
    });

    return sendSuccess(res, 201, "Custom role created", { role });
  })
);

rolesRouter.patch(
  "/:roleId",
  requirePermission("roles:manage"),
  validateRequest({ params: roleIdParamsSchema, body: updateRoleSchema }),
  asyncHandler(async (req: Request, res: Response) => {
    const role = await RoleModel.findOne({
      _id: req.params.roleId,
      businessId: req.tenant!.businessId
    });
    if (!role) {
      throw new NotFoundError("Role not found");
    }
    if (role.code === "BUSINESS_OWNER") {
      throw new BadRequestError("Owner role permissions cannot be restricted");
    }

    if (req.body.permissions) {
      const invalid = (req.body.permissions as string[]).filter((p) => !permissionSet.has(p));
      if (invalid.length > 0) {
        throw new BadRequestError(`Invalid permission keys: ${invalid.join(", ")}`);
      }
      role.permissions = req.body.permissions;
    }
    if (req.body.name !== undefined) role.name = req.body.name;
    if (req.body.description !== undefined) role.description = req.body.description;

    await role.save();
    return sendSuccess(res, 200, "Role updated", { role });
  })
);

const permissionsRouter = Router();
permissionsRouter.use(requireAuth);
permissionsRouter.get("/", (_req: Request, res: Response) => {
  return sendSuccess(res, 200, "Canonical permissions catalog", {
    permissions: ALL_PERMISSIONS
  });
});

export { permissionsRouter, rolesRouter };
