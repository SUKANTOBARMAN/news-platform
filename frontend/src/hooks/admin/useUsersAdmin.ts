import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { assignRole, getUserById, listAllUsers, removeRole, toggleJournalistStatus } from "@/api/users";


export function useAllUsers(skip = 0, limit = 50) {
  return useQuery({
    queryKey: ["admin", "users", skip, limit],
    queryFn: () => listAllUsers(skip, limit),
  });
}

export function useUserById(userId: number) {
  return useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: () => getUserById(userId),
    enabled: !!userId,
  });
}

export function useAssignRole(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: number) => assignRole(userId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "user", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}

export function useRemoveRole(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: number) => removeRole(userId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "user", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
  });
}

export function useToggleJournalistStatus(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => toggleJournalistStatus(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "user", userId] }),
  });
}