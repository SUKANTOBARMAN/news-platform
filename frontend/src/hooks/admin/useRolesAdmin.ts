import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createRole, listPermissions, listRoles, setRolePermissions } from "@/api/users";

export function useRolesAdmin() {
  return useQuery({
    queryKey: ["admin", "roles"],
    queryFn: listRoles,
  });
}

export function usePermissionsAdmin() {
  return useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: listPermissions,
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createRole(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
  });
}

export function useSetRolePermissions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, permissionIds }: { roleId: number; permissionIds: number[] }) =>
      setRolePermissions(roleId, permissionIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
  });
}
