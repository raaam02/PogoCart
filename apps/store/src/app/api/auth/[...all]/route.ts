import { getAuth } from "@/server/auth";
import { authProvider } from "@/server/session";

const handler = async (request: Request) =>
  authProvider === "better-auth" ? (await getAuth()).handler(request) : new Response("Not found", { status: 404 });

export { handler as GET, handler as POST };
