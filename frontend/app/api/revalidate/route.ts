import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";

/** Called by the Express API after an admin decision or category change. */
export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-revalidate-secret");
  if (!process.env.SESSION_SECRET || secret !== process.env.SESSION_SECRET) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const tags: string[] = Array.isArray(body.tags) ? body.tags : [];
  for (const tag of tags) revalidateTag(tag, "max");
  revalidateTag("biographies", "max");
  revalidateTag("categories", "max");
  return NextResponse.json({ ok: true, revalidated: tags });
}
