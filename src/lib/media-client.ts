import { supabase } from "@/integrations/supabase/client";

// Media client reusing the authenticated Supabase client
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const mediaClient: any = supabase;