import { formatDay, formatTime } from "../../utils/time";
import { isoDate } from "../stats/period";
import { fullName } from "../users/directory";

type Person = { id: string; firstName: string; lastName: string };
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
    {fullName(boughtBy)}
    {user.id !== boughtBy.id && fullName(user) && <small>registrert av {fullName(user)}</small>}
  </>
);
