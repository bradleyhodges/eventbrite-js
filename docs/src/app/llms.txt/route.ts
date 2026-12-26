import { markdown } from "@/lib/source";

export const dynamic = "force-static";

export const GET = (): Response => new Response(markdown.index());
