import { siteConfig } from "@/config/site";

export default function Products() {
  return (
    <section id="products" className="py-20 px-4 sm:px-6 bg-white dark:bg-gray-950">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-4xl sm:text-5xl font-bold text-center mb-12 text-gray-900 dark:text-white">
          Products I&apos;ve built
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {siteConfig.products.map((p) => (
            <li key={p.name}>
              <a
                href={p.url}
                target="_blank"
                rel="noopener"
                className="block h-full rounded-2xl border border-gray-200 dark:border-gray-800 p-6 hover:border-blue-500 transition-colors"
              >
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{p.name}</h3>
                <p className="mt-2 text-gray-600 dark:text-gray-400">{p.description}</p>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
