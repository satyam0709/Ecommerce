import { AdminShell } from "@/components/layout/AdminShell";
export const metadata = {
  title: {
    default: "Admin",
    template: "%s | Admin",
  },
  robots: {
    index: false,
    follow: false,
  },
};
export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
