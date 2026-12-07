import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------------------------------------------------------------------------
// Public read-only listing fetches (active rows only — enforced by RLS too).
// ---------------------------------------------------------------------------

const LISTING_TABLES = {
  umrah_packages: true,
  work_demands: true,
  tourist_visas: true,
  tour_packages: true,
  business_invitations: true,
} as const;

export type ListingTable = keyof typeof LISTING_TABLES;

function assertTable(table: string): ListingTable {
  if (!(table in LISTING_TABLES)) throw new Error("Unknown listing table");
  return table as ListingTable;
}

function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys aren't JWTs — send apikey only.
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const getUmrahPackages = createServerFn({ method: "GET" }).handler(async () => {
  // Auto-delete expired packages: the moment a package's departure date has
  // passed, it is removed from the database itself, so it can never show
  // again — no manual cleanup needed. Only dated, active rows are deleted;
  // undated packages ("departure on request") and drafts are left untouched.
  // A failure here must never break the listing — the booking engine also
  // filters expired rows client-side as a fallback.
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date().toISOString().slice(0, 10);
    // Mark (never delete) passed departures so a public request can't destroy data.
    await supabaseAdmin.from("umrah_packages").update({ status: "expired" }).eq("status", "active").lt("departure_date", today);
  } catch {
    // Prune failed (e.g. service key not configured) — fall through to the
    // filtered read below so the page still works.
  }
  const { data, error } = await publicClient()
    .from("umrah_packages")
    .select("*")
    .eq("status", "active")
    .order("departure_date", { ascending: true });
  if (error) return [];
  return data;
});

export const getWorkDemands = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("work_demands")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: true });
  if (error) return [];
  return data;
});

export const getTouristVisas = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("tourist_visas")
    .select("*")
    .eq("status", "active")
    .order("country", { ascending: true });
  if (error) return [];
  return data;
});

export const getTours = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("tour_packages")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: true });
  if (error) return [];
  return data;
});

export const getBusinessInvitations = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("business_invitations")
    .select("*")
    .eq("status", "active")
    .order("country", { ascending: true });
  if (error) return [];
  return data;
});

// Blog briefs for the /blogs route loader — server-side so the posts are in
// the HTML crawlers see (previously the page fetched them client-side only
// and search engines saw an empty list).
export const getBlogs = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("blogs")
    .select("id,title,query,country,cover_image,sections,created_at")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) return [];
  return data ?? [];
});

// Single blog brief for the /blogs/$id detail route — server-side so the
// article (title, meta, body) is in the HTML crawlers see. Returns null
// when the id does not exist; the route renders a "not found" state itself
// instead of throwing notFound() (see the note in src/routes/$.tsx — the
// notFound flow renders an empty SSR body).
export const getBlogById = createServerFn({ method: "GET" })
  .inputValidator((id: unknown) => {
    if (typeof id !== "string" || id.length === 0 || id.length > 100) {
      throw new Error("Invalid blog id");
    }
    return id;
  })
  .handler(async ({ data: id }) => {
    const { data, error } = await publicClient()
      .from("blogs")
      .select("id,title,query,country,cover_image,sections,created_at")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) return null;
    return data;
  });

// ---------------------------------------------------------------------------
// Admin CRUD — every handler verifies the admin role server-side.
// ---------------------------------------------------------------------------

async function requireAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin, error } = await (context.supabase as any).rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Error("Forbidden — admin role required");
}

const COMMON = ["notes", "source_file", "source_page", "status"];
const EDITABLE: Record<ListingTable, Set<string>> = {
  umrah_packages: new Set([...COMMON, "airline", "currency", "departure_city", "departure_date", "duplicate_note", "flights", "madinah_distance", "madinah_hotel", "madinah_nights", "makkah_distance", "makkah_hotel", "makkah_nights", "pkg_no", "poster_no", "price_double", "price_quad", "price_sharing", "price_triple", "return_date", "route", "source_ref", "total_nights"]),
  work_demands: new Set([...COMMON, "advance_payment", "benefits", "charges", "country", "eligibility", "experience", "job_title", "requirements", "salary_text", "total_cost", "vacancies"]),
  tourist_visas: new Set([...COMMON, "charges", "country", "documents", "duration_options", "payment_options", "processing_time", "visa_type"]),
  tour_packages: new Set([...COMMON, "country", "duration_text", "inclusions", "itinerary", "price_text", "title", "travel_dates"]),
  business_invitations: new Set([...COMMON, "charges", "country", "requirements", "service_text"]),
};
const STATUSES = new Set(["draft", "active", "expired", "archived"]);
function sanitize(table: ListingTable, input: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (!EDITABLE[table].has(k)) throw new Error(`Field not allowed: ${k}`);
    out[k] = v;
  }
  if ("status" in out && !STATUSES.has(String(out["status"]))) throw new Error("Invalid status");
  return out;
}

const TableInput = z.object({ table: z.string().min(1).max(40) });

export const adminListRows = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => TableInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const table = assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from(table)
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const UpdateInput = z.object({
  table: z.string().min(1).max(40),
  id: z.string().uuid(),
  patch: z.record(z.string(), z.unknown()),
});

export const adminUpdateRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const table = assertTable(data.table);
    const patch = sanitize(table, data.patch);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin.from(table) as any).update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const InsertInput = z.object({
  table: z.string().min(1).max(40),
  row: z.record(z.string(), z.unknown()),
});

export const adminInsertRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InsertInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const table = assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inserted, error } = await (supabaseAdmin.from(table) as any).insert(sanitize(table, data.row)).select("*").single();
    if (error) throw new Error(error.message);
    return inserted;
  });

const DeleteInput = z.object({ table: z.string().min(1).max(40), id: z.string().uuid() });

export const adminDeleteRow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DeleteInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const table = assertTable(data.table);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from(table).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
