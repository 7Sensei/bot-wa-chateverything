export interface HokHeroMetadata {
  cnName?: string;
  role?: string;
  lanes?: string[];
  focus?: string;
  specialty?: string;
  region?: string;
  location?: string;
  faction?: string;
  identity?: string;
  species?: string;
  height?: string;
  heroId?: number;
}

export type HokHeroMetadataProvider = Readonly<Record<string, HokHeroMetadata>>;
