export type PricingSource = {
  title: string;
  publisher: string;
  publishedAt: string;
  accessedAt: string;
  url: string;
  notes: string;
};

export type RepairEstimate = {
  minimum: number | null;
  maximum: number | null;
  available: boolean;
  method: string;
  verified: boolean;
  unit: string | null;
  sources: PricingSource[];
  reason: string;
};

export type Detection = {
  id: string;
  className: string;
  confidence: number;
  box: [number, number, number, number];
  areaRatio: number;
  areaPercent: number;
  severity: string;
  severityNote: string;
  repair: RepairEstimate;
};

export type InspectionImage = {
  id: string;
  name: string;
  width: number;
  height: number;
  detections: Detection[];
};

export type AnalysisResult = {
  model: string;
  modelFile: string;
  confidence: number;
  vehicleSegment: string;
  workshop: string;
  images: InspectionImage[];
  pricingStatus: "indicative";
  disclaimer: string;
};
