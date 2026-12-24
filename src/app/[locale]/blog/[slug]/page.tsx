import { blogId, blogPath, blogSlug } from "@/lib/blog-slugs";
import { notFound, permanentRedirect } from "next/navigation";
import { getBlog, getBlogs } from "@/lib/api/d4h/blogs";
import { pick } from "@/lib/blog";
import BlogPost from "./BlogPost";
type Props = {params: Promise<{locale:string;slug:string}>};
function readSlug(segment: string) {
  try {
    return decodeURIComponent(segment).normalize("NFC");
  } catch {
    return "";
  }
}

export async function generateMetadata({params}:Props){
 const {locale,slug: segment}=await params;
 const slug = readSlug(segment);
 const id = blogId(slug);
 const post = id ? await getBlog(String(id), locale) : null;
 if(!post || !id)return {};
 const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://www.zuwara.net";
 const localizedUrl = (lang: string) => new URL(blogPath(lang, blogSlug(id, post.title.en, lang)), origin).href;
 return {
   title: pick(post.title, locale),
   description: pick(post.excerpt, locale),
   alternates: { canonical: localizedUrl(locale), languages: { en: localizedUrl("en"), ar: localizedUrl("ar") } },
 };
}
export default async function BlogPostPage({params}:Props){
 const {locale,slug: segment}=await params;
 const slug = readSlug(segment);
 const id = blogId(slug);
 const post = id ? await getBlog(String(id), locale) : null;
 if(!post)notFound();
 if (slug !== post.slug) permanentRedirect(blogPath(locale, post.slug));
 const posts=await getBlogs(locale);
 return <BlogPost key={post.slug} post={post} related={posts.filter(p=>p.slug!==post.slug).slice(0,6)}/>;
}