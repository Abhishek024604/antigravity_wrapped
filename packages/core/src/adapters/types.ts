import type {
  NormalizedDataset,
  StoreInspection
} from "@agy-wrapped/shared";

export interface DetectionResult {
  detected: boolean;
  locationCount: number;
  warnings: string[];
}

export interface ExtractOptions {
  dateRange?: {
    from?: string;
    to?: string;
  };
  includeTitles?: boolean;
  maxSessions?: number;
  maxFileBytes?: number;
}

export interface AntigravityAdapter {
  id: string;
  detect(): Promise<DetectionResult>;
  inspect(): Promise<StoreInspection[]>;
  extract(options?: ExtractOptions): Promise<NormalizedDataset>;
}
