export interface CourierOption {
  id: string;
  label: string;
  buildTrackingUrl: (awb: string) => string | null;
}

export const COURIER_OPTIONS: CourierOption[] = [
  {
    id: "DTDC",
    label: "DTDC",
    buildTrackingUrl: (awb) =>
      `https://tracking.dtdc.com/ctbs-tracking/customerInterface.tr?submitName=showCITrackingDetails&cType=Consignment&cnNo=${encodeURIComponent(awb)}`,
  },
  {
    id: "Delhivery",
    label: "Delhivery",
    buildTrackingUrl: (awb) =>
      `https://www.delhivery.com/track-v2/package/${encodeURIComponent(awb)}`,
  },
  {
    id: "BlueDart",
    label: "BlueDart",
    buildTrackingUrl: (awb) =>
      `https://www.bluedart.com/tracking?trackFor=0&trackNo=${encodeURIComponent(awb)}`,
  },
  {
    id: "India Post",
    label: "India Post",
    buildTrackingUrl: () =>
      `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`,
  },
  {
    id: "Shree Tirupati",
    label: "Shree Tirupati",
    buildTrackingUrl: () => `https://www.shreetirupaticourier.net/`,
  },
  {
    id: "Trackon",
    label: "Trackon",
    buildTrackingUrl: () => `https://trackon.in/`,
  },
  {
    id: "Porter / Local Rider",
    label: "Porter / Local Rider",
    buildTrackingUrl: () => null,
  },
  {
    id: "Other",
    label: "Other Courier",
    buildTrackingUrl: () => null,
  },
];

export function buildCourierTrackingUrl(
  courierName?: string | null,
  trackingNumber?: string | null
): string | null {
  const courier = (courierName || "").trim();
  const awb = (trackingNumber || "").trim();
  if (!courier || !awb) return null;

  const found = COURIER_OPTIONS.find(
    (c) => c.id.toLowerCase() === courier.toLowerCase()
  );
  return found ? found.buildTrackingUrl(awb) : null;
}
