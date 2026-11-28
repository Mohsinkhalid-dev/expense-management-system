import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDocument } from "@/lib/queries/credit-cards";

export const dynamic = "force-dynamic";

/** Redirects to a short-lived signed URL for the owner's document (used by the PDF preview modal). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const doc = await getDocument(user.id, id);
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(doc.bucket).createSignedUrl(doc.storagePath, 60);
  if (error || !data) return NextResponse.json({ error: "Could not sign URL" }, { status: 500 });

  return NextResponse.redirect(data.signedUrl, {
    status: 302,
    headers: { "Cache-Control": "private, no-store" },
  });
}
