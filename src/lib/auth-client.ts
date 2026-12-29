import { createAuthClient } from "better-auth/react";
import { magicLinkClient } from "better-auth/client/plugins";
import { MAIL_LANG_HEADER } from "./mail-lang";

export const authClient = createAuthClient({
  plugins: [magicLinkClient()],
  fetchOptions: {
    onRequest: (ctx) => {
      if (typeof window !== "undefined") ctx.headers.set(MAIL_LANG_HEADER, window.location.pathname.split("/")[1] ?? "");
      return ctx;
    },
  },
});
