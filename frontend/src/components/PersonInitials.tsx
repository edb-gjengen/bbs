import clsx from "clsx";
import React from "react";

import { hue, personInitials } from "../utils/initials";
import styles from "./PersonInitials.module.css";

type PersonInitialsProps = {
  person: { firstName: string; lastName: string };
  /** Gives it the size and shape that a picture has there. */
  className?: string;
};

/** In place of a picture, for someone who has none: their initials on a colour of their own. */
export const PersonInitials = ({ person, className }: PersonInitialsProps): React.JSX.Element => (
  <span
    className={clsx(styles.initials, className)}
    style={{ "--hue": hue(`${person.firstName} ${person.lastName}`) } as React.CSSProperties}
    aria-hidden="true"
  >
    {personInitials(person)}
  </span>
);
