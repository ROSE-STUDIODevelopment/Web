import { Link } from 'react-router-dom';
import { usePageSeo } from '../hooks/usePageSeo';

export function NotFoundPage() {
  usePageSeo({
    title: 'Page Not Found | Rose Studio',
    description: 'The requested page could not be found on Rose Studio.',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 text-center space-y-4">
      <p className="font-mono text-xs text-red-400">404</p>
      <h1 className="text-3xl font-display font-bold text-white">Page Not Found</h1>
      <p className="text-sm text-zinc-400">
        The route you visited does not exist. Explore our services or product catalog instead.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="btn-crimson inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white rounded-lg"
        >
          Back Home
        </Link>
        <Link
          to="/products"
          className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-white/10 text-zinc-200 hover:bg-white/5 rounded-lg"
        >
          Browse Catalog
        </Link>
      </div>
    </div>
  );
}
