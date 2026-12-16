import React from "react";

import { djangoUrl } from "../utils/api";

/** Django's protection against other sites logging people out wants this cookie's value with the form. */
const csrfToken = () => /(?:^|; )csrftoken=([^;]*)/.exec(document.cookie)?.[1] ?? "";

/** Logs out, and comes back to the page at `next`. */
export const LogoutButton = ({ next }: { next: string }): React.JSX.Element => (
  <form
    method="post"
    action={djangoUrl("/accounts/logout/")}
    onSubmit={({ currentTarget }) => {
      // Not before now, since logging in from another tab changes it
      (currentTarget.elements.namedItem("csrfmiddlewaretoken") as HTMLInputElement).value = csrfToken();
    }}
  >
    <input type="hidden" name="csrfmiddlewaretoken" />
    <input type="hidden" name="next" value={next} />
    <button type="submit">Logg ut</button>
  </form>
);
