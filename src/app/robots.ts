import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/clearance", "/products/", "/about", "/fabric-care", "/policies", "/terms"],
        disallow: ["/admin", "/checkout", "/api/"],
      },
    ],
    sitemap: "https://labelanvi.com/sitemap.xml",
  };
}
