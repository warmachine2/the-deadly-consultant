interface SiteMeta {
  title: string;
  description: string;
  ogImage: string;
  ogTitle: string;
  ogDescription: string;
  twitterImage: string;
  twitterTitle: string;
  twitterDescription: string;
}

const SITE_META: SiteMeta = {
  title: "Zero To PM Consultant",
  description: "Your AI-Proof 90-Day Pivot to Data & AI Orchestration PM Consulting",
  ogImage: "https://www.zerotopmconsultant.com/og-image.png",
  ogTitle: "Zero To PM Consultant",
  ogDescription: "Your AI-Proof 90-Day Pivot to Data & AI Orchestration PM Consulting",
  twitterImage: "https://www.zerotopmconsultant.com/og-image.png",
  twitterTitle: "Zero To PM Consultant",
  twitterDescription: "Your AI-Proof 90-Day Pivot to Data & AI Orchestration PM Consulting",
};

export async function getSiteMeta(): Promise<SiteMeta> {
  return SITE_META;
}
