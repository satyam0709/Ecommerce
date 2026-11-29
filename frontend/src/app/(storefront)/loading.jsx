import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
export default function StorefrontLoading() {
  return (
    <Container className="space-y-8 py-section">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-24 w-full max-w-3xl" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </Container>
  );
}
