import { markdown } from "@/lib/source";

export const dynamic = "force-static";

export const GET = async (): Promise<Response> =>
    new Response(await markdown.full());
