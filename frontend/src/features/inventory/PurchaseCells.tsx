import { formatDay, formatTime } from "../../utils/time";
import { isoDate } from "../stats/period";

type Person = { id: string; displayName: string };
type Purchase = { created: string; boughtOn: string; user: Person; boughtBy: Person };

/** When the goods were bought, and when that was registered if it was another day. For a table cell. */
export const BoughtWhen = ({ purchase: { boughtOn, created } }: { purchase: Purchase }) =>
  boughtOn === isoDate(new Date(created)) ? (
    <>{formatTime(created)}</>
  ) : (
    <>
      {formatDay(boughtOn)}
      <small>registrert {formatTime(created)}</small>
    </>
  );

/** Who bought the goods, and who registered it if that was someone else. For a table cell. */
export const BoughtBy = ({ purchase: { boughtBy, user } }: { purchase: Purchase }) => (
  <>
    {boughtBy.displayName}
    {user.id !== boughtBy.id && <small>registrert av {user.displayName}</small>}
  </>
);
