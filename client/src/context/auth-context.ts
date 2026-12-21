import { createContext } from "react";
import type {
  AccessibleBusiness,
  ActiveBusinessDetails,
  AuthUser,
  OrganizationSummary
} from "@/types/domain";
import type { AuthResponsePayload } from "@/services/authService";

export interface AuthContextValue {
  user: AuthUser | null;
  organizations: OrganizationSummary[];
  businesses: AccessibleBusiness[];
  activeBusinessId: string | null;
  activeBusinessDetails: ActiveBusinessDetails | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (input: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
  }) => Promise<AuthResponsePayload>;
  logout: () => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  setUser: (user: AuthUser) => void;
  hasPermission: (permission: string) => boolean;
  hasModule: (moduleKey: string) => boolean;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
