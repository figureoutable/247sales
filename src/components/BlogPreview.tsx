import Link from "next/link";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { client } from "@/sanity/lib/client";
import { latestPostsQuery } from "@/sanity/lib/queries";
import { getLocalLatestPosts } from "@/data/blog-posts";
import { mergePostLists, type PostListItem } from "@/lib/blog-posts-merge";

async function getLatestPosts(): Promise<PostListItem[]> {
  let sanityPosts: PostListItem[] = [];
  try {
    if (client) sanityPosts = await client.fetch<PostListItem[]>(latestPostsQuery);
  } catch {
    // use local posts only
  }

  const localPosts = getLocalLatestPosts(12).map((p) => ({
    _id: p._id,
    title: p.title,
    slug: p.slug,
    category: p.category,
    publishedAt: p.publishedAt,
    mainImage: p.mainImage,
    excerpt: p.excerpt,
  }));

  return mergePostLists(sanityPosts, localPosts).slice(0, 3);
}

export async function BlogPreview() {
  const posts = await getLatestPosts();

  if (posts.length === 0) return null;
  return (
    <div>
      <h3><Newspaper aria-hidden />Latest articles</h3>
      <ul>
        {posts.map(post => (
          <li key={post._id}>
            <Link href={`/blog/${post.slug.current}`}>{post.title}<ArrowUpRight aria-hidden /></Link>
          </li>
        ))}
      </ul>
      <Link href="/blog">All articles <ArrowUpRight aria-hidden /></Link>
    </div>
  );
}
