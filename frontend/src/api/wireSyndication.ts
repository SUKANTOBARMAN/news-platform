import { apiClient } from "@/api/client";
import type { SyndicatedArticle, SyndicationPartner, WireIngestion, WireSource } from "@/types";

// ── Wire Sources ──

export async function createWireSource(name: string, sourceType: string): Promise<WireSource> {
  const { data } = await apiClient.post<WireSource>("/editorial/integrity/wire-sources", {
    name,
    source_type: sourceType,
  });
  return data;
}

export async function listWireSources(): Promise<WireSource[]> {
  const { data } = await apiClient.get<WireSource[]>("/editorial/integrity/wire-sources");
  return data;
}

// ── Wire Ingestion ──

export async function simulateWireIngest(
  sourceId: number,
  externalId: string,
  headline: string,
  body: string,
): Promise<WireIngestion> {
  const { data } = await apiClient.post<WireIngestion>(
    `/editorial/integrity/wire-sources/${sourceId}/ingest`,
    { external_id: externalId, headline, body },
  );
  return data;
}

export async function listWireIngestions(statusFilter?: string): Promise<WireIngestion[]> {
  const { data } = await apiClient.get<WireIngestion[]>("/editorial/integrity/wire-ingestions", {
    params: statusFilter ? { status_filter: statusFilter } : undefined,
  });
  return data;
}

export async function mapWireIngestion(ingestionId: number, articleId: number): Promise<WireIngestion> {
  const { data } = await apiClient.post<WireIngestion>(
    `/editorial/integrity/wire-ingestions/${ingestionId}/map`,
    { article_id: articleId },
  );
  return data;
}

export async function rejectWireIngestion(ingestionId: number): Promise<WireIngestion> {
  const { data } = await apiClient.post<WireIngestion>(
    `/editorial/integrity/wire-ingestions/${ingestionId}/reject`,
  );
  return data;
}

// ── Syndication ──

export async function createSyndicationPartner(
  partnerName: string,
  contentDelayHours: number,
  revenueSharePercentage: number,
): Promise<SyndicationPartner> {
  const { data } = await apiClient.post<SyndicationPartner>(
    "/editorial/integrity/syndication-partners",
    { partner_name: partnerName, content_delay_hours: contentDelayHours, revenue_share_percentage: revenueSharePercentage },
  );
  return data;
}

export async function listSyndicationPartners(): Promise<SyndicationPartner[]> {
  const { data } = await apiClient.get<SyndicationPartner[]>("/editorial/integrity/syndication-partners");
  return data;
}

export async function syndicateArticle(articleId: number, partnerId: number): Promise<SyndicatedArticle> {
  const { data } = await apiClient.post<SyndicatedArticle>(
    `/editorial/integrity/articles/${articleId}/syndicate`,
    null,
    { params: { partner_id: partnerId } },
  );
  return data;
}

export async function syncSyndicatedArticle(syndicatedId: number): Promise<SyndicatedArticle> {
  const { data } = await apiClient.post<SyndicatedArticle>(
    `/editorial/integrity/syndicated/${syndicatedId}/sync`,
  );
  return data;
}

export async function listArticleSyndications(articleId: number): Promise<SyndicatedArticle[]> {
  const { data } = await apiClient.get<SyndicatedArticle[]>(
    `/editorial/integrity/articles/${articleId}/syndications`,
  );
  return data;
}