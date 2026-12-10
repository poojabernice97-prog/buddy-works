import { BuddyWorkspace } from "@/components/buddy-workspace";
import { LandingPage } from "@/components/landing-page";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const signedIn = await hasSession();
  if (!signedIn) return <LandingPage />;
  return <BuddyWorkspace />;
}

async function hasSession(): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return false;
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return Boolean(data.user);
  } catch {
    return false;
  }
}
