import { pageAlternates, publicMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { articleSchema } from "@/lib/structured-data";
import { blogId, blogPath } from "@/lib/blog-slugs";
import { notFound, permanentRedirect } from "next/navigation";
import { headers } from "next/headers";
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
 const other = await getBlog(String(id), locale === "ar" ? "en" : "ar").catch(() => null);
 const path = (value: string) => blogPath("en", value);
 const links = pageAlternates(locale, path(locale === "en" ? post.slug : other?.slug ?? post.slug),
   path(locale === "ar" ? post.slug : other?.slug ?? post.slug));
 return publicMetadata(locale, other ? links : { canonical: links.canonical },
   pick(post.title, locale), pick(post.excerpt, locale), {
     type: "article", image: post.cover, articleHost: (await headers()).get("host"),
   });
}
export default async function BlogPostPage({params}:Props){
 const {locale,slug: segment}=await params;
 const slug = readSlug(segment);
 const id = blogId(slug);
 const post = id ? await getBlog(String(id), locale) : null;
 if(!post)notFound();
 if (slug !== post.slug) permanentRedirect(blogPath(locale, post.slug));
 const posts=await getBlogs(locale);
 return <>
   <JsonLd data={articleSchema(locale, blogPath("en", post.slug), {
     headline: pick(post.title, locale),
     description: pick(post.excerpt, locale),
     date: post.date,
     image: post.cover,
   })} />
   <BlogPost key={post.slug} post={post} related={posts.filter(p=>p.slug!==post.slug).slice(0,6)}/>
 </>;
}
