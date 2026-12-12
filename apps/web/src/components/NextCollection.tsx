import Link from "next/link";
import type { Collection } from "@/lib/api";
import { imageUrl, srcSet } from "@/lib/images";
import { ArrowRight } from "./icons";

/** The band at the foot of a public collection, linking to the next one. */
export function NextCollection({ collection }: { collection: Collection }) {
  const cover = collection.cover;
  return (
    <section aria-label="Next collection" className="border-t border-line">
      <Link
        href={`/collections/${collection.slug}`}
        className="page group flex flex-col items-start justify-between gap-6 py-16 sm:flex-row sm:items-center"
      >
        <div>
          <p className="eyebrow mb-2">Next collection</p>
          <p className="display flex items-center gap-4 text-[30px] group-hover:text-accent sm:text-section">
            {collection.title}
            <ArrowRight size={32} className="flex-none transition-transform group-hover:translate-x-1" />
          </p>
        </div>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- the API generates the sizes
          <img
            src={imageUrl(collection.slug, cover.id, "grid-small")}
            srcSet={srcSet(collection.slug, cover, ["grid-small", "grid"])}
            sizes="240px"
            alt=""
            loading="lazy"
            className="aspect-[3/2] w-60 flex-none object-cover"
            style={{ backgroundColor: cover.dominantColor ?? "var(--color-soft)" }}
          />
        )}
      </Link>
    </section>
  );
}
