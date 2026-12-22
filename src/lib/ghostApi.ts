import { BlogPost } from "@/components/BlogCard";

export interface GhostPost {
  id: string;
  title: string;
  slug: string;
  html?: string;
  feature_image?: string;
  excerpt?: string;
  custom_excerpt?: string;
  published_at: string;
  reading_time?: number;
  tags?: Array<{ name: string; slug: string }>;
}

export interface GhostResponse {
  posts: GhostPost[];
  meta: {
    pagination: {
      page: number;
      limit: number;
      pages: number;
      total: number;
    };
  };
}

interface BlogCatalogData {
  generated_at?: string;
  posts: GhostPost[];
  pages: GhostPost[];
}

let catalogPromise: Promise<BlogCatalogData> | null = null;

async function loadCatalog(): Promise<BlogCatalogData> {
  if (!catalogPromise) {
    catalogPromise = import("@/data/blogCatalog.json").then((mod) => {
      const data = (mod.default || mod) as BlogCatalogData;
      return {
        generated_at: data.generated_at,
        posts: Array.isArray(data.posts) ? data.posts : [],
        pages: Array.isArray(data.pages) ? data.pages : [],
      };
    });
  }
  return catalogPromise;
}

export const fetchPosts = async (page: number = 1, limit: number = 20): Promise<GhostResponse> => {
  const catalog = await loadCatalog();
  const total = catalog.posts.length;
  const safeLimit = Math.max(1, limit);
  const pages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * safeLimit;
  const slice = catalog.posts.slice(start, start + safeLimit);

  return {
    posts: slice,
    meta: {
      pagination: {
        page: safePage,
        limit: safeLimit,
        pages,
        total,
      },
    },
  };
};

export const fetchPostBySlug = async (slug: string): Promise<GhostPost | null> => {
  const catalog = await loadCatalog();
  return catalog.posts.find((p) => p.slug === slug) || null;
};

export const fetchPageBySlug = async (slug: string): Promise<GhostPost | null> => {
  const catalog = await loadCatalog();
  return catalog.pages.find((p) => p.slug === slug) || null;
};

export const transformGhostPost = (ghostPost: GhostPost): BlogPost => {
  return {
    id: ghostPost.id,
    title: ghostPost.title,
    excerpt: ghostPost.custom_excerpt || ghostPost.excerpt || "",
    feature_image: ghostPost.feature_image,
    reading_time: ghostPost.reading_time,
    published_at: ghostPost.published_at,
    tags: ghostPost.tags,
    slug: ghostPost.slug,
  };
};
