import { redirect } from "next/navigation";

// Self-hosted: there is no marketing landing page. Unauthenticated visitors go
// straight to sign-in. (Authenticated users are redirected to /assets by
// middleware before this component ever renders.)
export default function Home() {
  redirect("/login");
}
