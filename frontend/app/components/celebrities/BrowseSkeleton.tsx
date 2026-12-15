export default function BrowseSkeleton() {
  return (
    <div className="mt-9" aria-busy="true" aria-label="Loading biographies">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <span key={index} className="skeleton h-9 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <span className="skeleton h-11 w-64 rounded-xl" />
        <span className="skeleton h-11 w-44 rounded-xl" />
      </div>
      <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index}>
            <div className="skeleton aspect-square w-full rounded-2xl" />
            <div className="skeleton mt-4 h-5 w-2/3 rounded" />
            <div className="skeleton mt-2 h-4 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
