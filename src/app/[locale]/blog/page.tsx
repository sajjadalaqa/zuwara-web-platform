import { landingMetadata } from "@/lib/landing-metadata";
import { getBlogs } from "@/lib/api/d4h/blogs";
// src/app/[locale]/blog/page.tsx
import BlogView from "./BlogView";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
};

export async function generateMetadata({ params }: Props) {
  return landingMetadata((await params).locale, "/blog");
}

export default async function BlogPage({ params, searchParams }: Props) {
  const [{ category }, { locale }] = await Promise.all([searchParams, params]);
  const posts = await getBlogs(locale);
  return <BlogView posts={posts} initialCategory={category ?? "all"} />;
}