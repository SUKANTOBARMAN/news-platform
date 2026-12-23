import { apiClient } from "@/api/client";
import type { AdCampaign, AdZone } from "@/types";

export async function listAdZones(): Promise<AdZone[]> {
  const { data } = await apiClient.get<AdZone[]>("/admin/ads/zones");
  return data;
}

export async function createAdZone(
  zoneName: string,
  slug: string,
  width?: number,
  height?: number,
): Promise<AdZone> {
  const { data } = await apiClient.post<AdZone>("/admin/ads/zones", {
    zone_name: zoneName,
    slug,
    width,
    height,
  });
  return data;
}

export async function listAdCampaigns(): Promise<AdCampaign[]> {
  const { data } = await apiClient.get<AdCampaign[]>("/admin/ads/campaigns");
  return data;
}

export interface AdCampaignCreatePayload {
  title: string;
  client_name: string;
  ad_zone_id: number;
  target_url: string;
  start_date: string;
  end_date: string;
  total_budget?: number;
}

export async function createAdCampaign(payload: AdCampaignCreatePayload): Promise<AdCampaign> {
  const { data } = await apiClient.post<AdCampaign>("/admin/ads/campaigns", payload);
  return data;
}

export async function recordSpend(campaignId: number, amount: number): Promise<AdCampaign> {
  const { data } = await apiClient.post<AdCampaign>(
    `/admin/ads/campaigns/${campaignId}/spend`,
    null,
    { params: { amount } },
  );
  return data;
}