import { useQuery } from "@apollo/client/react";
import { useParams } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import { SchemaUser as User, UserDetailDocument, SchemaUserProfile as UserProfile } from "../../types";
import { formatSum } from "../../utils/currency";
import { formatDate, formatMonth } from "../../utils/time";
import { PurchasesOverTimeChart } from "../stats/PurchasesOverTimeChart";
import { NoPurchases } from "../stats/StatsView";
import styles from "./UserDetail.module.css";

const UserDetail = () => {
  const { userId } = useParams();
  const { data, loading, error } = useQuery(UserDetailDocument, { variables: { userId: userId || "" }, skip: !userId });

  if (loading && !data) return <div>Laster …</div>;

  if (error) return <GQLError error={error} />;

  const user = data?.user as User;
  const profile = user?.profile as UserProfile | null;

  // Such as a login made with createsuperuser
  if (!profile) {
    return (
      <div>
        <h1>{user.firstName || "Uten navn"}</h1>
        <p>Denne brukeren har ingen profil i BBS, så det er ingen statistikk å vise.</p>
      </div>
    );
  }

  // Without any, lastPurchaseDate is the year 1
  const hasPurchases = profile.topMonths.length > 0;
  return (
    <div className={styles.userDetail}>
      <div>
        <h1>
          {profile.image && (
            <img className={styles.picture} src={profile.image} alt={`Profilbilde av ${user.firstName}`} />
          )}{" "}
          {user.firstName}
        </h1>
        <div>
          <div>Statistikk</div>
          <ul>
            <li>
              Saldo: <strong>{formatSum(Number(profile.balance))} kr</strong>
            </li>
            <li>
              Siste kjøp: <strong>{hasPurchases ? formatDate(profile.lastPurchaseDate) : "Aldri"}</strong>
            </li>
            <li>
              Kjøp totalt: <strong>{formatSum(Number(profile.orderSumTotal))} kr</strong>
            </li>
          </ul>
        </div>
        <br />
        <div>
          <div>Topp 5 måneder</div>
          {hasPurchases ? (
            <table className={styles.months}>
              <thead>
                <tr>
                  <th scope="col">Måned</th>
                  <th scope="col" className="number">
                    Kjøp
                  </th>
                  <th scope="col" className="number">
                    Sum
                  </th>
                </tr>
              </thead>
              <tbody>
                {profile.topMonths.map((topMonth) => (
                  <tr key={topMonth.period}>
                    <th scope="row">{formatMonth(topMonth.period)}</th>
                    <td className="number">{topMonth.count}</td>
                    <td className="number">{formatSum(Number(topMonth.sum))} kr</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <NoPurchases />
          )}
        </div>
      </div>
      <div>
        <h2>Kjøp over tid</h2>
        {profile.productOrderStats.length ? (
          <div className={styles.chart}>
            <PurchasesOverTimeChart stats={profile.productOrderStats} />
          </div>
        ) : (
          <NoPurchases />
        )}
      </div>
    </div>
  );
};
export default UserDetail;
