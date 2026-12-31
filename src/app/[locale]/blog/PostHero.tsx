import { Link } from "@/i18n/navigation";
import { formatDate, getCategory, pick, type BlogPostData } from "@/lib/blog";
import BlogCover from "./BlogCover";
import styles from "./post-hero.module.css";

const Svg = ({ d, size = 15 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
);
const BACK = "M19 12H5M11 6l-6 6 6 6";
const CAL = "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z";
const CLOCK = "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2";

type Props = {
  post: BlogPostData;
  locale: string;
  backLabel: string;   // e.g. "Back to blog"
  readLabel: string;   // e.g. "5 min read"
};

export default function PostHero({ post, locale, backLabel, readLabel }: Props) {
  const cat = getCategory(post.category);
  const title = pick(post.title, locale);

  return (
    <header className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.content}>
          <Link href="/blog" className={styles.back}>
            <Svg d={BACK} size={18} />
            {backLabel}
          </Link>
          {cat && <span className={styles.tag}>{pick(cat.name, locale)}</span>}
          <h1 className={styles.title} dir="auto">{title}</h1>
          {pick(post.excerpt, locale) && <p className={styles.excerpt} dir="auto">{pick(post.excerpt, locale)}</p>}
          <div className={styles.meta}>
            {pick(post.author, locale) && <strong>{pick(post.author, locale)}</strong>}
            {post.date && <time dateTime={post.date}><Svg d={CAL} /> {formatDate(post.date, locale)}</time>}
            {readLabel && <span><Svg d={CLOCK} /> {readLabel}</span>}
          </div>
        </div>
        <div className={styles.media}>
          <BlogCover category={post.category} cover={post.cover} alt={title} hero />
        </div>
      </div>
    </header>
  );
}
