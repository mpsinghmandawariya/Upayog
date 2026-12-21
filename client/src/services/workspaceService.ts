import { apiClient, persistActiveBusinessId } from "./apiClient";
import type {
  AccessibleBusiness,
  ActiveBusinessDetails,
  BranchItem,
  BusinessCategoryCode,
  OrganizationSummary
} from "@/types/domain";

export interface RoleRecord {
  _id: string;
  name: string;
  code: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

export interface EmployeeRecord {
  _id: string;
  employeeCode: string;
  displayName: string;
  email: string;
  mobile: string;
  address?: string;
  designation: string;
  isSalesperson: boolean;
  status: "ACTIVE" | "SUSPENDED";
  roleId: RoleRecord;
  branchIds: Array<{ _id: string; name: string; code: string }>;
  createdAt: string;
}

export const workspaceService = {
  async listOrganizations(): Promise<OrganizationSummary[]> {
    const res = await apiClient.get("/organizations");
    return res.data.data.organizations as OrganizationSummary[];
  },

  async createOrganization(input: { name: string; billingEmail?: string }) {
    const res = await apiClient.post("/organizations", input);
    return res.data.data.organization as OrganizationSummary;
  },

  async listBusinessTypes() {
    const res = await apiClient.get("/business-types");
    return res.data.data.businessTypes as Array<{
      code: BusinessCategoryCode;
      name: string;
      description: string;
      defaultModules: string[];
      recommendedUnits: string[];
      requiresGstByDefault: boolean;
      dynamicFields: string[];
    }>;
  },

  async listBusinesses(): Promise<AccessibleBusiness[]> {
    const res = await apiClient.get("/businesses");
    return res.data.data.businesses as AccessibleBusiness[];
  },

  async createBusiness(input: {
    organizationId: string;
    businessType: BusinessCategoryCode;
    name: string;
    gstin?: string;
    pan?: string;
    email: string;
    mobile: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    financialYearStartMonth?: number;
    invoicePrefix?: string;
    allowNegativeStock?: boolean;
    gstEnabled?: boolean;
    upiId?: string;
    upiPayeeName?: string;
  }) {
    const res = await apiClient.post("/businesses", input);
    return res.data.data;
  },

  async switchBusiness(businessId: string): Promise<ActiveBusinessDetails> {
    const res = await apiClient.post(`/businesses/${businessId}/switch`);
    persistActiveBusinessId(businessId);
    return res.data.data as ActiveBusinessDetails;
  },

  async getBusinessDetails(businessId: string): Promise<ActiveBusinessDetails> {
    const res = await apiClient.get(`/businesses/${businessId}`);
    return res.data.data as ActiveBusinessDetails;
  },

  async updateBusiness(businessId: string, input: Record<string, unknown>) {
    const res = await apiClient.patch(`/businesses/${businessId}`, input);
    return res.data.data.business;
  },

  async updateBusinessConfig(businessId: string, input: Record<string, unknown>) {
    const res = await apiClient.patch(`/businesses/${businessId}/configuration`, input);
    return res.data.data.configuration;
  },

  async listBranches(): Promise<BranchItem[]> {
    const res = await apiClient.get("/branches");
    return res.data.data.branches as BranchItem[];
  },

  async createBranch(input: {
    name: string;
    code: string;
    mobile: string;
    email?: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    isPrimary?: boolean;
  }) {
    const res = await apiClient.post("/branches", input);
    return res.data.data.branch as BranchItem;
  },

  async listRoles(): Promise<RoleRecord[]> {
    const res = await apiClient.get("/roles");
    return res.data.data.roles as RoleRecord[];
  },

  async listAllPermissions(): Promise<string[]> {
    const res = await apiClient.get("/permissions");
    return res.data.data.permissions as string[];
  },

  async listEmployees(search?: string): Promise<EmployeeRecord[]> {
    const res = await apiClient.get("/employees", { params: { search, limit: 100 } });
    return res.data.data.employees as EmployeeRecord[];
  },

  async createEmployee(input: {
    fullName: string;
    email: string;
    mobile: string;
    password?: string;
    designation: string;
    roleId: string;
    branchIds: string[];
    isSalesperson: boolean;
  }) {
    const res = await apiClient.post("/employees", input);
    return res.data.data.employee;
  },

  async updateEmployee(employeeId: string, input: Record<string, unknown>) {
    const res = await apiClient.patch(`/employees/${employeeId}`, input);
    return res.data.data.employee;
  },

  async listActivityLogs() {
    const res = await apiClient.get("/employees/activity", { params: { limit: 50 } });
    return res.data.data.logs as Array<{
      _id: string;
      action: string;
      resourceType: string;
      createdAt: string;
      actorUserId?: { fullName: string; email: string };
    }>;
  },

  async getAttendance(date?: string) {
    const res = await apiClient.get("/employees/attendance", {
      params: date ? { date } : undefined
    });
    return res.data.data as {
      dateKey: string;
      summary: {
        totalEmployees: number;
        present: number;
        halfDay: number;
        absent: number;
        leave: number;
        unmarked: number;
      };
      records: Array<{
        employee: EmployeeRecord;
        attendance: {
          _id: string;
          status: "PRESENT" | "HALF_DAY" | "ABSENT" | "LEAVE";
          checkInTime?: string;
          checkOutTime?: string;
          notes?: string;
        } | null;
        monthStats: {
          present: number;
          halfDay: number;
          absent: number;
          leave: number;
        };
      }>;
    };
  },

  async markAttendance(input: {
    memberId: string;
    dateKey?: string;
    status: "PRESENT" | "HALF_DAY" | "ABSENT" | "LEAVE";
    checkInTime?: string;
    notes?: string;
  }) {
    const res = await apiClient.post("/employees/attendance", input);
    return res.data.data.attendance;
  },

  async selfCheckInAttendance() {
    const res = await apiClient.post("/employees/attendance/self-checkin");
    return res.data.data.attendance;
  },

  async uploadPhoto(file: File, entityType = "GENERAL", entityId = "new") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("entityType", entityType);
    formData.append("entityId", entityId);
    const res = await apiClient.post("/attachments/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return res.data.data.attachment as {
      _id: string;
      url: string;
      originalName: string;
      mimeType: string;
    };
  }
};
