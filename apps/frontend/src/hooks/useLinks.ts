import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { linkApi } from "../services/api";
import type { Link } from "../types";

interface UseLinksOptions {
  teamUuid?: string;
  folderUuid?: string;
}

export const useLinks = ({ teamUuid, folderUuid }: UseLinksOptions) => {
  const queryClient = useQueryClient();
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // useQuery로 교체 - loading/error 자동 관리
  const {
    data: links = [],
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: ["links", teamUuid, folderUuid, selectedTags],
    queryFn: async () => {
      const options: {
        teamUuid: string;
        folderUuid?: string;
        tags?: string[];
      } = {
        teamUuid: teamUuid!,
        folderUuid,
      };
      if (selectedTags.length > 0) options.tags = selectedTags;

      const response = await linkApi.getLinks(options);
      return response.success ? response.data : [];
    },
    enabled: !!teamUuid && !!folderUuid, // 둘 다 있을 때만 요청
  });

  // 진짜 낙관적 삭제 - API 응답 전에 UI에서 먼저 제거
  const deleteMutation = useMutation({
    mutationFn: (linkUuid: string) => linkApi.deleteLink(linkUuid),
    onMutate: async (linkUuid) => {
      // 진행 중인 refetch 취소 (race condition 방지)
      await queryClient.cancelQueries({
        queryKey: ["links", teamUuid, folderUuid, selectedTags],
      });
      // 현재 데이터 백업 (롤백용)
      const previous = queryClient.getQueryData<Link[]>([
        "links",
        teamUuid,
        folderUuid,
        selectedTags,
      ]);
      // UI 즉시 업데이트
      queryClient.setQueryData(
        ["links", teamUuid, folderUuid, selectedTags],
        (old: Link[]) => old.filter((l) => l.linkUuid !== linkUuid),
      );
      return { previous };
    },
    onError: (_err, _linkUuid, context) => {
      // 실패하면 롤백
      queryClient.setQueryData(
        ["links", teamUuid, folderUuid, selectedTags],
        context?.previous,
      );
    },
  });

  const filteredLinks = useMemo(() => {
    if (!searchQuery.trim()) return links;
    const query = searchQuery.toLowerCase();
    return links.filter(
      (link) =>
        link.title.toLowerCase().includes(query) ||
        link.summary.toLowerCase().includes(query) ||
        link.tags.some((tag) => tag.toLowerCase().includes(query)),
    );
  }, [links, searchQuery]);

  const handleTagClick = useCallback((tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
  }, []);

  const removeTag = useCallback((tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t !== tag));
  }, []);

  const clearTags = useCallback(() => setSelectedTags([]), []);

  return {
    links,
    filteredLinks,
    loading,
    error,
    selectedTags,
    searchQuery,
    fetchLinks: () =>
      queryClient.invalidateQueries({
        queryKey: ["links", teamUuid, folderUuid],
      }),
    deleteLink: deleteMutation.mutate,
    setSearchQuery,
    handleTagClick,
    removeTag,
    clearTags,
  };
};
