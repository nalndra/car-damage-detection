export type RepairEstimate = {
  minimum: number;
  maximum: number;
  method: string;
  verified: boolean;
  reason?: string;
  source?: string;
  sourceUrl?: string;
  lastVerified?: string;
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
  pricingStatus: "placeholder";
  disclaimer: string;
};
