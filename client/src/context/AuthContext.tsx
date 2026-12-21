import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AuthContext } from "@/context/auth-context";
import { useTheme } from "@/hooks/useTheme";
import {
  clearAuthStorage,
  getStoredAccessToken,
  getStoredBusinessId,
  persistActiveBusinessId
} from "@/services/apiClient";
import { authService, type AuthResponsePayload } from "@/services/authService";
import { workspaceService } from "@/services/workspaceService";
import type {
  AccessibleBusiness,
  ActiveBusinessDetails,
  AuthUser,
  OrganizationSummary
} from "@/types/domain";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [businesses, setBusinesses] = useState<AccessibleBusiness[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(getStoredBusinessId());
  const [activeBusinessDetails, setActiveBusinessDetails] =
    useState<ActiveBusinessDetails | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(getStoredAccessToken()));
  const { setBusinessThemeId } = useTheme();

  useEffect(() => {
    setBusinessThemeId(activeBusinessDetails?.business.businessType ?? null);
  }, [activeBusinessDetails, setBusinessThemeId]);

  const loadWorkspaceData = useCallback(async (preferredBusinessId?: string | null) => {
    const [orgs, bizList] = await Promise.all([
      workspaceService.listOrganizations(),
      workspaceService.listBusinesses()
    ]);
    setOrganizations(orgs);
    setBusinesses(bizList);

    const candidateId =
      preferredBusinessId && bizList.some((b) => b.id === preferredBusinessId)
        ? preferredBusinessId
        : bizList[0]?.id ?? null;

    if (candidateId) {
      persistActiveBusinessId(candidateId);
      setActiveBusinessId(candidateId);
      const details = await workspaceService.getBusinessDetails(candidateId);
      setActiveBusinessDetails(details);
    } else {
      persistActiveBusinessId(null);
      setActiveBusinessId(null);
      setActiveBusinessDetails(null);
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const profile = await authService.getProfile();
    setUser(profile);
    await loadWorkspaceData(getStoredBusinessId());
  }, [loadWorkspaceData]);

  useEffect(() => {
    const token = getStoredAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const profile = await authService.getProfile();
        if (cancelled) return;
        setUser(profile);
        await loadWorkspaceData(getStoredBusinessId());
      } catch {
        if (!cancelled) {
          clearAuthStorage();
          setUser(null);
          setOrganizations([]);
          setBusinesses([]);
          setActiveBusinessId(null);
          setActiveBusinessDetails(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadWorkspaceData]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const result = await authService.login({ identifier, password });
      setUser(result.user);
      await loadWorkspaceData(getStoredBusinessId());
    },
    [loadWorkspaceData]
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      mobile: string;
      password: string;
      confirmPassword: string;
    }): Promise<AuthResponsePayload> => {
      const result = await authService.register(input);
      setUser(result.user);
      await loadWorkspaceData(null);
      return result;
    },
    [loadWorkspaceData]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setOrganizations([]);
    setBusinesses([]);
    setActiveBusinessId(null);
    setActiveBusinessDetails(null);
  }, []);

  const switchBusiness = useCallback(async (businessId: string) => {
    const details = await workspaceService.switchBusiness(businessId);
    setActiveBusinessId(businessId);
    setActiveBusinessDetails(details);
  }, []);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!activeBusinessDetails) return false;
      if (activeBusinessDetails.membership.roleCode === "BUSINESS_OWNER") return true;
      return activeBusinessDetails.membership.permissions.includes(permission);
    },
    [activeBusinessDetails]
  );

  const hasModule = useCallback(
    (moduleKey: string) => {
      if (!activeBusinessDetails) return false;
      return activeBusinessDetails.configuration.enabledModules.includes(moduleKey);
    },
    [activeBusinessDetails]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        organizations,
        businesses,
        activeBusinessId,
        activeBusinessDetails,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        switchBusiness,
        refreshWorkspace,
        setUser,
        hasPermission,
        hasModule
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
