import { useQuery } from "@apollo/client/react";
import React, { useState } from "react";
import { Link } from "react-router-dom";

import styles from "./UserList.module.css";
import { byLetter, fullName } from "./directory";
import { GQLError } from "../../components/GQLError";
import { SearchField } from "../../components/SearchField";
import { AllUsersDocument } from "../../types";
import { matchesSearch } from "../../utils/search";
import { isOldTimer } from "../../utils/users";

/** A directory, which is to look nothing like the cards where one chooses who buys or deposits. */
const UserList = (): React.JSX.Element => {
  const { data, loading, error } = useQuery(AllUsersDocument);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");

  const everyone = data?.allUsers || [];
  const searching = search.trim() !== "";
  const oldTimers = everyone.filter((user) => isOldTimer(user)).length;
  const people = searching
    ? everyone.filter((user) => matchesSearch(fullName(user), search))
    : everyone.filter((user) => showAll || !isOldTimer(user));

  return (
    <div className={styles.page}>
      <h2>Folk</h2>
      <section className={styles.create}>
        <div>
          <h3>Ny person?</h3>
          <p>Opprett en profil, så kan vedkommende sette inn penger og kjøpe drikke på saldo.</p>
        </div>
        <Link to="/users/create" className={`btn-primary ${styles.createLink}`}>
          + Opprett ny person
        </Link>
      </section>

      {loading && <div>Laster …</div>}
      {error && <GQLError error={error} />}
      {data && (
        <section>
          <h3>
            Alle som er registrert <span className={styles.count}>({everyone.length})</span>
          </h3>
          {everyone.length > 0 && (
            <SearchField label="Søk etter person" placeholder="Søk på navn" value={search} onChange={setSearch} />
          )}
          {!everyone.length && <p>Ingen er registrert ennå.</p>}
          {searching && !people.length && <p>Fant ingen med det navnet.</p>}
          {people.length > 0 && (
            <div className={styles.directory}>
              {byLetter(people).map(({ letter, people: group }) => (
                <section key={letter} className={styles.group}>
                  <h4>{letter}</h4>
                  <ul>
                    {group.map((user) => (
                      <li key={user.id}>
                        <Link to={`/user/${user.id}`}>
                          {user.profile?.image ? (
                            <img src={user.profile.image} alt="" loading="lazy" />
                          ) : (
                            <span className={styles.noPicture} />
                          )}
                          <span>{fullName(user) || "Uten navn"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          {/* A search is for everyone already */}
          {!searching && oldTimers > 0 && (
            <p className={styles.oldTimers}>
              {!showAll && `${oldTimers} som ikke har kjøpt noe på et halvt år, er skjult.`}
              <button type="button" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Skjul gamliser" : "Vis alle"}
              </button>
            </p>
          )}
        </section>
      )}
    </div>
  );
};
export default UserList;
