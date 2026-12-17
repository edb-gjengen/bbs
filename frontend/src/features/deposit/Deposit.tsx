import clsx from "clsx";
import React from "react";

import { DecimalInput } from "../../components/DecimalInput";
import { QUICK_AMOUNTS } from "../kiosk/deposit";
import { PeopleList } from "../users/PeopleList";
import { UserCard } from "../users/UserCard";
import styles from "./Deposit.module.css";
import { useDeposit } from "./useDeposit";

const Deposit = (): React.JSX.Element => {
  const {
    loading,
    selectedUser,
    toggleSelectedUser,
    amount,
    setAmount,
    amountProblem,
    method,
    chooseMethod,
    vippsTo,
    setVippsTo,
    vippsRecipients,
    userQuery,
    setUserQuery,
    filteredUsers,
    selectedUserDetails,
    reset,
    onSubmit,
    depositing,
  } = useDeposit();

  if (loading) {
    return <div>Laster …</div>;
  }

  return (
    <div className={clsx(styles.deposit, { [styles.chosen]: selectedUser })}>
      <h2 className={styles.heading}>Hvem skal sette inn penger?</h2>
      <div className={styles.search}>
        <input
          name="userQuery"
          onChange={(event: React.FormEvent<HTMLInputElement>) => setUserQuery(event.currentTarget.value)}
          value={userQuery}
          placeholder="Filtrér på navn"
          aria-label="Filtrér personer på navn"
        />
        {userQuery !== "" && (
          <button type="button" onClick={() => setUserQuery("")}>
            Vis alle
          </button>
        )}
      </div>
      <section className={styles.amountSection} aria-label="Innskudd">
        <h2>Hvor mye?</h2>
        {selectedUserDetails ? (
          <p className={styles.selectedUser}>
            Innskudd til{" "}
            <strong>
              {selectedUserDetails.firstName} {selectedUserDetails.lastName}
            </strong>
          </p>
        ) : (
          <p className={styles.selectedUser}>Velg en person fra listen</p>
        )}
        <label className={styles.amountLabel} htmlFor="deposit-amount">
          Beløp
        </label>
        <div className={styles.amountInput}>
          <DecimalInput
            id="deposit-amount"
            name="amount"
            aria-invalid={!!amountProblem}
            aria-describedby="deposit-problem"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0"
          />
          <span>kr</span>
        </div>
        <p id="deposit-problem" className={styles.problem} role="status">
          {amountProblem}
        </p>
        <div className={styles.quickAmounts}>
          {QUICK_AMOUNTS.map((quick) => (
            <button
              key={quick}
              type="button"
              aria-pressed={amount === String(quick)}
              onClick={() => setAmount(String(quick))}
            >
              {quick}
            </button>
          ))}
        </div>
        <p className={styles.amountLabel}>Betalt med</p>
        <div className={styles.quickAmounts}>
          {(
            [
              ["KONTANT", "Kontant"],
              ["VIPPS", "Vipps"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={method === value} onClick={() => chooseMethod(value)}>
              {label}
            </button>
          ))}
        </div>
        {method === "VIPPS" && (
          <>
            <p className={styles.amountLabel}>Hvem fikk pengene på Vipps?</p>
            {vippsRecipients.length ? (
              <div className={styles.quickAmounts}>
                {vippsRecipients.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={vippsTo === person.id}
                    onClick={() => setVippsTo(person.id)}
                  >
                    {person.firstName} {person.lastName}
                  </button>
                ))}
              </div>
            ) : (
              <p className={styles.problem}>
                Ingen er satt opp til å ta imot Vipps. Kryss av for «Vipps recipient» på personen i Django-admin.
              </p>
            )}
          </>
        )}
        <div className={styles.checkout}>
          <button
            type="button"
            onClick={onSubmit}
            className="primary"
            disabled={depositing || !method || (method === "VIPPS" && !vippsTo)}
          >
            Sett inn
          </button>
          <button type="button" onClick={reset}>
            Start på nytt
          </button>
        </div>
      </section>
      <PeopleList
        className={styles.userList}
        chosen={selectedUser}
        onChange={() => {
          toggleSelectedUser(selectedUser);
          setUserQuery("");
        }}
      >
        {filteredUsers.map((user) => (
          <UserCard
            key={user.id}
            active={selectedUser === user.id}
            onUser={() => toggleSelectedUser(user.id)}
            user={user}
          />
        ))}
      </PeopleList>
    </div>
  );
};
export default Deposit;
