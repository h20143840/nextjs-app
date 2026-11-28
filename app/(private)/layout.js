import RequireAuth from "@/components/RequireAuth";

export default function PrivateLayout({ children }) {
  return <RequireAuth>{children}</RequireAuth>;
}
