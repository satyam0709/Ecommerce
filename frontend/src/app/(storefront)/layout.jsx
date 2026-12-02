import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { FlyToCartLayer } from "@/components/ui/FlyToCart";

export default function StorefrontLayout({ children }) {
  return (
    <StorefrontShell>
      {children}
      <FlyToCartLayer />
    </StorefrontShell>
  );
}
