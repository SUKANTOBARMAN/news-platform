import { apiClient } from "@/api/client";

/**
 * ধাপ ৩ — বাকি সব রিসোর্সের এডিট/মোছা/স্টেট-অ্যাকশন কল (এক জায়গায়)।
 * পেজগুলো প্রয়োজনমতো এখান থেকে import করবে।
 */
const A = "/admin";

const patch = async <T = unknown>(url: string, body: unknown) => (await apiClient.patch<T>(url, body)).data;
const post = async <T = unknown>(url: string, body?: unknown) => (await apiClient.post<T>(url, body)).data;
const del = async (url: string) => {
  await apiClient.delete(url);
};

export const billingManage = {
  updatePlan: (id: number, p: Record<string, unknown>) => patch(`${A}/billing/plans/${id}`, p),
  reactivatePlan: (id: number) => patch(`${A}/billing/plans/${id}/reactivate`, {}),
  deletePlan: (id: number) => del(`${A}/billing/plans/${id}`),
  updateRule: (id: number, p: Record<string, unknown>) => patch(`${A}/billing/paywall-rules/${id}`, p),
  deleteRule: (id: number) => del(`${A}/billing/paywall-rules/${id}`),
  updateInstitution: (id: number, p: Record<string, unknown>) => patch(`${A}/billing/institutions/${id}`, p),
  removeInstitutionDomain: (id: number, domainId: number) => del(`${A}/billing/institutions/${id}/domains/${domainId}`),
};

export const adsManage = {
  updateZone: (id: number, p: Record<string, unknown>) => patch(`${A}/ads/zones/${id}`, p),
  deleteZone: (id: number) => del(`${A}/ads/zones/${id}`),
  updateCampaign: (id: number, p: Record<string, unknown>) => patch(`${A}/ads/campaigns/${id}`, p),
  pauseCampaign: (id: number) => post(`${A}/ads/campaigns/${id}/pause`),
  resumeCampaign: (id: number) => post(`${A}/ads/campaigns/${id}/resume`),
  deleteCampaign: (id: number) => del(`${A}/ads/campaigns/${id}`),
  updateClassifiedCategory: (id: number, p: Record<string, unknown>) => patch(`${A}/ads/classified-categories/${id}`, p),
  deleteClassifiedCategory: (id: number) => del(`${A}/ads/classified-categories/${id}`),
};

export const circulationManage = {
  updateContract: (id: number, p: Record<string, unknown>) => patch(`${A}/circulation/contracts/${id}`, p),
  terminateContract: (id: number) => post(`${A}/circulation/contracts/${id}/terminate`),
  deleteContract: (id: number) => del(`${A}/circulation/contracts/${id}`),
  updateInvoice: (id: number, p: Record<string, unknown>) => patch(`${A}/circulation/invoices/${id}`, p),
  voidInvoice: (id: number) => post(`${A}/circulation/invoices/${id}/void`),
  deleteInvoice: (id: number) => del(`${A}/circulation/invoices/${id}`),
};

export const marketingManage = {
  listPolls: async () => (await apiClient.get(`${A}/marketing/polls`)).data,
  updatePoll: (id: number, p: Record<string, unknown>) => patch(`${A}/marketing/polls/${id}`, p),
  closePoll: (id: number) => post(`${A}/marketing/polls/${id}/close`),
  reopenPoll: (id: number) => post(`${A}/marketing/polls/${id}/reopen`),
  deletePoll: (id: number) => del(`${A}/marketing/polls/${id}`),
  deleteNotification: (id: number) => del(`${A}/marketing/notifications/${id}`),
};

export const engagementManage = {
  updatePuzzle: (id: number, p: Record<string, unknown>) => patch(`${A}/engagement/puzzles/${id}`, p),
  publishPuzzle: (id: number) => post(`${A}/engagement/puzzles/${id}/publish`),
  unpublishPuzzle: (id: number) => post(`${A}/engagement/puzzles/${id}/unpublish`),
  deletePuzzle: (id: number) => del(`${A}/engagement/puzzles/${id}`),
  listComments: async (status?: string) => (await apiClient.get(`${A}/engagement/comments`, { params: { status_filter: status } })).data,
  moderateComment: (id: number, newStatus: "approved" | "pending" | "hidden" | "spam") =>
    apiClient.post(`${A}/engagement/comments/${id}/moderate`, null, { params: { new_status: newStatus } }).then((r) => r.data),
  deleteComment: (id: number) => del(`${A}/engagement/comments/${id}`),
};

export const taxonomyManage = {
  updateTag: (id: number, p: Record<string, unknown>) => patch(`${A}/taxonomy/tags/${id}`, p),
  mergeTag: (id: number, targetId: number) => post(`${A}/taxonomy/tags/${id}/merge/${targetId}`),
  deleteTopic: (id: number) => del(`${A}/taxonomy/topics/${id}`),
  reorderCategories: (ids: number[]) => post(`${A}/taxonomy/categories/reorder`, { category_ids: ids }),
};

export const webhookManage = {
  update: (id: number, p: Record<string, unknown>) => patch(`${A}/compliance/webhooks/${id}`, p),
  rotateSecret: (id: number) => post(`${A}/compliance/webhooks/${id}/rotate-secret`),
};

export const flagManage = {
  remove: (id: number) => del(`${A}/experiments/flags/${id}`),
};

const E = "/editorial";
export const integrityManage = {
  updateFactCheck: (id: number, p: Record<string, unknown>) => patch(`${E}/integrity/fact-checks/${id}`, p),
  deleteFactCheck: (id: number) => del(`${E}/integrity/fact-checks/${id}`),
  updateCorrection: (id: number, p: Record<string, unknown>) => patch(`${E}/integrity/corrections/${id}`, p),
  deleteCorrection: (id: number) => del(`${E}/integrity/corrections/${id}`),
  updateSocialPost: (id: number, p: Record<string, unknown>) => patch(`${E}/integrity/social-posts/${id}`, p),
  deleteSocialPost: (id: number) => del(`${E}/integrity/social-posts/${id}`),
  updateWireSource: (id: number, p: Record<string, unknown>) => patch(`${E}/integrity/wire-sources/${id}`, p),
  deleteWireSource: (id: number) => del(`${E}/integrity/wire-sources/${id}`),
  updatePartner: (id: number, p: Record<string, unknown>) => patch(`${E}/integrity/syndication-partners/${id}`, p),
  rotatePartnerKey: (id: number) => post(`${E}/integrity/syndication-partners/${id}/rotate-key`),
  deletePartner: (id: number) => del(`${E}/integrity/syndication-partners/${id}`),
};

export const multimediaManage = {
  updatePodcast: (id: number, p: Record<string, unknown>) => patch(`${E}/multimedia/podcasts/${id}`, p),
  deletePodcast: (id: number) => del(`${E}/multimedia/podcasts/${id}`),
  updateEpisode: (id: number, p: Record<string, unknown>) => patch(`${E}/multimedia/episodes/${id}`, p),
  deleteEpisode: (id: number) => del(`${E}/multimedia/episodes/${id}`),
  updateLiveEvent: (id: number, p: Record<string, unknown>) => patch(`${E}/multimedia/live-events/${id}`, p),
  deleteLiveEvent: (id: number) => del(`${E}/multimedia/live-events/${id}`),
  setLiveUpdateFlags: (eventId: number, updateId: number, p: { is_pinned?: boolean; is_breaking?: boolean }) =>
    patch(`${E}/multimedia/live-events/${eventId}/updates/${updateId}`, p),
};

export const userSideManage = {
  updateClassified: (id: number, p: Record<string, unknown>) => patch(`/user/classifieds/${id}`, p),
  markSold: (id: number) => post(`/user/classifieds/${id}/mark-sold`),
  renewClassified: (id: number) => post(`/user/classifieds/${id}/renew`),
  deleteClassified: (id: number) => del(`/user/classifieds/${id}`),
  updateEvent: (id: number, p: Record<string, unknown>) => patch(`/user/events/${id}`, p),
  cancelEvent: (id: number) => post(`/user/events/${id}/cancel`),
  deleteEvent: (id: number) => del(`/user/events/${id}`),
  updateTier: (eventId: number, tierId: number, p: Record<string, unknown>) => patch(`/user/events/${eventId}/tiers/${tierId}`, p),
  deleteTier: (eventId: number, tierId: number) => del(`/user/events/${eventId}/tiers/${tierId}`),
  editComment: (id: number, body: string) => patch(`/user/engagement/comments/${id}`, { body }),
  updateDevice: (id: number, p: Record<string, unknown>) => patch(`/user/profile/devices/${id}`, p),
  deleteDevice: (id: number) => del(`/user/profile/devices/${id}`),
};

export const menuManage = {
  updateItem: (menuId: number, itemId: number, p: Record<string, unknown>) => patch(`${A}/settings/menus/${menuId}/items/${itemId}`, p),
  deleteItem: (menuId: number, itemId: number) => del(`${A}/settings/menus/${menuId}/items/${itemId}`),
  reorder: (menuId: number, itemIds: number[]) => post(`${A}/settings/menus/${menuId}/reorder`, { item_ids: itemIds }),
};

export const pageManage = {
  revisions: async (pageId: number) => (await apiClient.get(`${A}/settings/pages/${pageId}/revisions`)).data as PageRevisionRow[],
  restore: (pageId: number, revId: number) => post(`${A}/settings/pages/${pageId}/revisions/${revId}/restore`),
};
export interface PageRevisionRow {
  id: number;
  title: string;
  created_at: string;
  changed_by_name: string | null;
  content: { blocks?: { type: string; text: string }[] };
}

export const reportManage = {
  list: async () => (await apiClient.get(`${A}/engagement/comment-reports`)).data as ReportedComment[],
  resolve: (commentId: number, action: "dismiss" | "hide" | "spam") =>
    apiClient.post(`${A}/engagement/comments/${commentId}/reports/resolve`, null, { params: { action } }).then((r) => r.data),
  report: (commentId: number, reason: string, note?: string) => post(`/user/engagement/comments/${commentId}/report`, { reason, note }),
};
export interface ReportedComment {
  id: number;
  body: string;
  status: string;
  article_id: number;
  report_count: number;
  reasons: Record<string, number>;
}

/** পোল ফলাফল CSV — টোকেন লাগে বলে সরাসরি লিংক নয়, blob হিসেবে নামিয়ে সেভ করি */
export async function downloadPollCsv(pollId: number) {
  const res = await apiClient.get(`${A}/marketing/polls/${pollId}/export.csv`, { responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `poll-${pollId}-results.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
