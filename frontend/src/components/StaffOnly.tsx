import React from "react";

import { djangoUrl } from "../utils/api";

type StaffOnlyProps = {
  title: string;
  /** What staff can do here, e.g. "registrere kort". */
  action: string;
  /** Where to come back to after logging in. */
  next: string;
  viewer?: { isAuthenticated: boolean; username: string };
};

/** Shown instead of a page that needs a staff login. */
export const StaffOnly = ({ title, action, next, viewer }: StaffOnlyProps): React.JSX.Element => (
  <div>
    <h2>{title}</h2>
    <p>
      {viewer?.isAuthenticated
        ? `Du er logget inn som ${viewer.username}, men må være administrator for å ${action}.`
        : `Du må være logget inn som administrator for å ${action}.`}{" "}
      <a href={djangoUrl(`/accounts/login/?next=${encodeURIComponent(next)}`)}>Logg inn</a>.
    </p>
  </div>
);
