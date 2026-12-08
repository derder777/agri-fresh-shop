import { Skeleton } from '@/components/ui/skeleton';

interface PageSkeletonProps {
  rows?: number;
}

export function PageSkeleton({ rows = 8 }: PageSkeletonProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <div className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <Skeleton className="mb-6 h-10 w-full max-w-xl" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="rounded-xl border bg-white p-4 shadow-sm">
              <Skeleton className="mx-auto mb-4 h-20 w-20 rounded-full" />
              <Skeleton className="mb-2 h-5 w-3/4" />
              <Skeleton className="mb-4 h-4 w-full" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-9 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}