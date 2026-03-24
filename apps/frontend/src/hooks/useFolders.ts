import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { folderApi } from "../services/api";
import type { Folder } from "../types";

interface UseFoldersOptions {
  selectedTeamUuid?: string;
}

export const useFolders = ({ selectedTeamUuid }: UseFoldersOptions) => {
  const queryClient = useQueryClient();
  // 선택된 팀 외의 다른 팀 폴더 (Sidebar에서 펼칠 때 fetch)
  const [otherTeamFolders, setOtherTeamFolders] = useState<Record<string, Folder[]>>({});

  // 선택된 팀 폴더는 useQuery로 (TeamPage와 캐시 공유!)
  const { data: selectedTeamFolderData = [] } = useQuery({
    queryKey: ["folders", selectedTeamUuid],
    queryFn: async () => {
      const res = await folderApi.getFolders(selectedTeamUuid!);
      return res.success ? res.data : [];
    },
    enabled: !!selectedTeamUuid,
  });

  // useEffect 없이 useMemo로 직접 파생 → 연쇄 리렌더 없음
  const teamFolders = useMemo(
    () => ({
      ...otherTeamFolders,
      ...(selectedTeamUuid ? { [selectedTeamUuid]: selectedTeamFolderData } : {}),
    }),
    [otherTeamFolders, selectedTeamUuid, selectedTeamFolderData],
  );

  // 사이드바에서 다른 팀 펼칠 때 (캐시 없으면 fetch)
  const fetchFoldersIfNeeded = useCallback(
    async (teamUuid: string) => {
      if (teamFolders[teamUuid]) return;
      const data = await queryClient.fetchQuery({
        queryKey: ["folders", teamUuid],
        queryFn: async () => {
          const res = await folderApi.getFolders(teamUuid);
          return res.success ? res.data : [];
        },
      });
      setOtherTeamFolders((prev) => ({ ...prev, [teamUuid]: data }));
    },
    [teamFolders, queryClient],
  );

  const getFoldersByTeam = useCallback(
    (teamUuid: string) => teamFolders[teamUuid] || [],
    [teamFolders],
  );

  // 폴더 생성 - 완료 후 캐시 무효화 → 자동 refetch
  const createFolder = useCallback(
    async (teamUuid: string, folderName: string): Promise<Folder> => {
      const response = await folderApi.createFolder({ teamUuid, folderName });
      if (response.success) {
        await queryClient.invalidateQueries({
          queryKey: ["folders", teamUuid],
        });
        return response.data;
      }
      throw new Error(response.message || "폴더 생성 실패");
    },
    [queryClient],
  );

  // 폴더 삭제 - 진짜 낙관적 업데이트 (UI 먼저, 실패 시 롤백)
  const deleteFolderMutation = useMutation({
    mutationFn: ({ folderUuid }: { teamUuid: string; folderUuid: string }) =>
      folderApi.deleteFolder(folderUuid),
    onMutate: async ({ teamUuid, folderUuid }) => {
      await queryClient.cancelQueries({ queryKey: ["folders", teamUuid] });
      const previous = queryClient.getQueryData<Folder[]>([
        "folders",
        teamUuid,
      ]);
      // UI 즉시 반영
      const updated = (previous || []).filter(
        (f) => f.folderUuid !== folderUuid,
      );
      queryClient.setQueryData(["folders", teamUuid], updated);
      // 선택된 팀은 useQuery가 자동 업데이트, 다른 팀만 직접 업데이트
      if (teamUuid !== selectedTeamUuid) {
        setOtherTeamFolders((prev: Record<string, Folder[]>) => ({ ...prev, [teamUuid]: updated }));
      }
      return { previous, teamUuid };
    },
    onError: (_err, _vars, context) => {
      if (context) {
        // 실패 시 원상복구
        queryClient.setQueryData(["folders", context.teamUuid], context.previous);
        if (context.teamUuid !== selectedTeamUuid) {
          setOtherTeamFolders((prev: Record<string, Folder[]>) => ({
            ...prev,
            [context.teamUuid]: context.previous || [],
          }));
        }
      }
    },
    onSettled: (_data, _err, { teamUuid }) => {
      queryClient.invalidateQueries({ queryKey: ["folders", teamUuid] });
    },
  });

  const deleteFolder = useCallback(
    (teamUuid: string, folderUuid: string) =>
      deleteFolderMutation.mutateAsync({ teamUuid, folderUuid }),
    [deleteFolderMutation],
  );

  // 폴더 이름 수정
  const renameFolder = useCallback(
    async (teamUuid: string, folderUuid: string, newName: string) => {
      const response = await folderApi.updateFolder(folderUuid, {
        folderName: newName,
      });
      if (response.success) {
        await queryClient.invalidateQueries({
          queryKey: ["folders", teamUuid],
        });
      }
    },
    [queryClient],
  );

  // refetchFolders는 invalidate로 대체
  const refetchFolders = useCallback(
    async (teamUuid: string) => {
      await queryClient.invalidateQueries({ queryKey: ["folders", teamUuid] });
    },
    [queryClient],
  );

  return {
    teamFolders,
    fetchFoldersIfNeeded,
    refetchFolders,
    getFoldersByTeam,
    createFolder,
    deleteFolder,
    renameFolder,
  };
};
