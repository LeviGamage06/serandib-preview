import { onRequest as goldenPass } from "./GoldenPass.js";

// Keep existing API clients and the studio sign-in POST on the original request.
export function onRequest(ctx) {
  const { method, url } = ctx.request;
  const target = new URL(url);
  if (target.origin !== "https://www.serandibweddingplanning.web.lk" ||
      (method !== "GET" && method !== "HEAD") || target.searchParams.has("api")) {
    return goldenPass(ctx);
  }
  target.pathname = "/GoldenPass";
  return new Response(null, {
    status: 308,
    headers: { location: target.href, "referrer-policy": "no-referrer" }
  });
}
