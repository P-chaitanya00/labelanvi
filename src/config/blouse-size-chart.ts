export const BLOUSE_SIZES = ["32", "34", "36", "38", "40", "42", "44"] as const;

export type BlouseSize = (typeof BLOUSE_SIZES)[number];

export interface BlouseMeasurements {
  bust: string;
  waist: string;
  shoulder: string;
  armholeRound: string;
  sleeveRound: string;
  blouseLength: string;
  bustPoint: string;
  underBust: string;
  sleeveLength: string;
}

export const MEASUREMENT_FIELDS: {
  key: keyof BlouseMeasurements;
  label: string;
  values: string[];
}[] = [
  { key: "bust", label: "Bust", values: ["32", "34", "36", "38", "40", "42", "44"] },
  { key: "waist", label: "Waist", values: ["26", "28", "30", "32", "34", "36", "38"] },
  {
    key: "shoulder",
    label: "Shoulder",
    values: ["13", "13.5", "14", "14.5", "15", "15.5", "16"],
  },
  {
    key: "armholeRound",
    label: "Armhole Round",
    values: ["15", "15.5", "16", "17", "18", "19", "20"],
  },
  {
    key: "sleeveRound",
    label: "Sleeve Round",
    values: ["10", "10.5", "11", "12", "13", "14", "15"],
  },
  {
    key: "blouseLength",
    label: "Blouse Length",
    values: ["13", "13.5", "14", "14.5", "15", "15.5", "16"],
  },
  {
    key: "bustPoint",
    label: "Bust Point",
    values: ["8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
  },
  {
    key: "underBust",
    label: "Under Bust",
    values: ["11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
  },
  {
    key: "sleeveLength",
    label: "Sleeve Length",
    values: ["10", "10", "10.5", "11", "11", "11.5", "12"],
  },
];

export const EMPTY_MEASUREMENTS: BlouseMeasurements = {
  bust: "",
  waist: "",
  shoulder: "",
  armholeRound: "",
  sleeveRound: "",
  blouseLength: "",
  bustPoint: "",
  underBust: "",
  sleeveLength: "",
};

export function getMeasurementsForSize(size: BlouseSize): BlouseMeasurements {
  const idx = BLOUSE_SIZES.indexOf(size);
  const result = { ...EMPTY_MEASUREMENTS };
  if (idx === -1) return result;
  for (const field of MEASUREMENT_FIELDS) {
    result[field.key] = field.values[idx] || "";
  }
  return result;
}
