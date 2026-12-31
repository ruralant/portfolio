// Only the addresses are bundled: crawlers and feed readers fetch the images, not visitors
const covers = import.meta.glob<string>("../assets/images/blog/*.{jpg,png}", {
  eager: true,
  import: "default",
  query: { w: "1200", h: "630", fit: "cover", format: "jpg", quality: "70" }
});

/** The address of a post's cover, cropped for link previews */
export const getCover = (mainImage: string | undefined): string | undefined => {
  if (!mainImage) return undefined;
  const cover = covers[`../assets/images/blog/${mainImage}`];
  if (!cover) throw new Error(`mainImage "${mainImage}" is not in src/lib/assets/images/blog`);
  return cover;
};
