import { useMutation, useQuery } from "@apollo/client/react";
import React, { useState } from "react";
import { Link } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import { OnScreenKeyboard } from "../../components/OnScreenKeyboard";
import styles from "../../components/ScanForm.module.css";
import { SortHeader } from "../../components/SortHeader";
import { useAllUsers } from "../../hooks/useFresh";
import { useSort } from "../../hooks/useSort";
import type { SortColumns } from "../../hooks/useSort";
import { useToast } from "../../hooks/useToast";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { CardsPageDocument, DeleteCardDocument, RegisterCardDocument } from "../../types";
import type { CardsPageQuery } from "../../types";
import { typeSentence } from "../../utils/keyboard";
import { formatDate } from "../../utils/time";

const MAX_LABEL = 64;

const fullName = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`.trim();

const sortColumns: SortColumns<CardsPageQuery["allCards"][number]> = {
  person: (card) => fullName(card.user),
  uid: (card) => card.uid,
  label: (card) => card.label,
  created: (card) => card.created,
};

const Cards = (): React.JSX.Element => {
  const { sort, sorted } = useSort(sortColumns);
  const { showToast } = useToast();
  const { config: scannerConfig } = useScanner();
  const { data, loading, error } = useQuery(CardsPageDocument);
  const { users: allUsers } = useAllUsers();
  const [registerCard, { loading: saving }] = useMutation(RegisterCardDocument, {
    refetchQueries: [CardsPageDocument],
  });
  const [deleteCard] = useMutation(DeleteCardDocument, { refetchQueries: [CardsPageDocument] });
  const [uid, setUid] = useState("");
  const [userId, setUserId] = useState("");
  const [label, setLabel] = useState("");
  const [keyboard, setKeyboard] = useState(false);

  const cards = data?.allCards || [];
  const users = [...(allUsers ?? [])].sort((a, b) => fullName(a).localeCompare(fullName(b), "nb"));
  const existingCard = uid ? cards.find((card) => card.uid === normalizeScan(uid)) : undefined;

  useScan(({ code, role }) => {
    if (role === "barcode") {
      showToast("Det var en strekkode. Hold et kort mot kortleseren.", "danger");
      return;
    }
    setUid(normalizeScan(code));
    // If the description field had focus, the reader typed the code into it too
    setLabel((current) => (current.endsWith(code) ? current.slice(0, -code.length) : current));
  });

  if (loading && !data) return <div>Laster …</div>;
  if (error) return <GQLError error={error} />;

  const reset = () => {
    setUid("");
    setUserId("");
    setLabel("");
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await registerCard({ variables: { uid, userId, label } });
      const response = result.data?.registerCard;
      if (response?.__typename === "RegisterCardSuccess") {
        showToast(`Kortet er registrert på ${fullName(response.card.user)}.`);
        reset();
      } else if (response?.__typename === "FormErrors") {
        showToast(response.message, "danger");
      }
    } catch (mutationError) {
      console.error("Registering card failed", mutationError);
      showToast("Kunne ikke registrere kortet.", "danger");
    }
  };

  const onDelete = async (card: (typeof cards)[number]) => {
    if (!window.confirm(`Fjerne kortet ${card.uid} fra ${fullName(card.user)}?`)) return;
    try {
      const result = await deleteCard({ variables: { cardId: card.id } });
      const response = result.data?.deleteCard;
      if (response?.__typename === "DeleteCardSuccess") {
        showToast(`Fjernet kortet fra ${fullName(card.user)}.`);
      } else if (response?.__typename === "FormErrors") {
        showToast(response.message, "danger");
      }
    } catch (mutationError) {
      console.error("Deleting card failed", mutationError);
      showToast("Kunne ikke fjerne kortet.", "danger");
    }
  };

  const readerOff = scannerConfig.devices.nfc.driver === "off";

  return (
    <div className={styles.page}>
      <h2>Kort</h2>
      <p className={styles.intro}>
        Koble et kort til en person, så kan de skanne kortet i kassa i stedet for å lete etter navnet sitt. En person
        kan ha flere kort.
      </p>

      <form className={styles.register} onSubmit={onSubmit}>
        <header>
          <h3>Registrer et kort</h3>
          <Link className="tap-target" to="/scanners">
            Skanneroppsett
          </Link>
        </header>
        <div className={styles.wide}>
          <label>
            Kort-ID
            <input
              required
              className={styles.code}
              value={uid}
              onChange={(event) => setUid(event.target.value)}
              placeholder={readerOff ? "Skriv inn" : "Skann eller skriv inn"}
              autoComplete="off"
              aria-describedby="card-status"
            />
          </label>
          <div id="card-status" className={styles.status} aria-live="polite">
            {existingCard ? (
              <>
                <span className={styles.notice}>
                  Kortet er allerede registrert på <strong>{fullName(existingCard.user)}</strong>.
                </span>
                <button type="button" onClick={() => onDelete(existingCard)}>
                  Fjern det
                </button>
              </>
            ) : uid ? (
              "Kortet er ikke registrert på noen ennå."
            ) : readerOff ? (
              "Kortleseren er slått av i skanneroppsettet."
            ) : (
              "Hold et kort mot kortleseren, så fylles ID-en ut av seg selv."
            )}
          </div>
        </div>
        <label>
          Person
          <select required value={userId} onChange={(event) => setUserId(event.target.value)}>
            <option value="">Velg person</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {fullName(user)}
              </option>
            ))}
          </select>
        </label>
        <div>
          <label>
            Beskrivelse (valgfritt)
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="F.eks. studentkort"
              maxLength={MAX_LABEL}
              inputMode={keyboard ? "none" : undefined}
            />
          </label>
          <button
            type="button"
            className={styles.keyboardToggle}
            onClick={() => setKeyboard((shown) => !shown)}
            aria-expanded={keyboard}
          >
            {keyboard ? "Skjul tastatur" : "Vis tastatur"}
          </button>
        </div>
        {keyboard && (
          <div className={styles.wide}>
            <OnScreenKeyboard
              digits
              onType={(change) => setLabel((current) => change(current).slice(0, MAX_LABEL))}
              typeLetter={typeSentence}
            />
          </div>
        )}
        <div className={styles.actions}>
          <button type="submit" className={`primary ${styles.submit}`} disabled={saving || !!existingCard}>
            {saving ? "Lagrer..." : "Registrer kort"}
          </button>
          <button type="button" onClick={reset}>
            Start på nytt
          </button>
        </div>
      </form>

      <section className={styles.section}>
        <h3>
          Registrerte kort <span className={styles.count}>({cards.length})</span>
        </h3>
        {!cards.length && <p>Ingen kort er registrert ennå.</p>}
        {!!cards.length && (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <SortHeader sort={sort} column="person">
                    Person
                  </SortHeader>
                  <SortHeader sort={sort} column="uid">
                    Kort-ID
                  </SortHeader>
                  <SortHeader sort={sort} column="label" className="phone-hidden">
                    Beskrivelse
                  </SortHeader>
                  <SortHeader sort={sort} column="created" className="phone-hidden" largestFirst>
                    Registrert
                  </SortHeader>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sorted(cards).map((card) => (
                  <tr key={card.id}>
                    <td>
                      <Link className="tap-target" to={`/user/${card.user.id}`}>
                        {fullName(card.user)}
                      </Link>
                      {card.label && <small className="phone-only">{card.label}</small>}
                    </td>
                    <td>
                      <code>{card.uid}</code>
                    </td>
                    <td className="phone-hidden">{card.label}</td>
                    <td className="phone-hidden">{formatDate(card.created)}</td>
                    <td>
                      <button type="button" onClick={() => onDelete(card)}>
                        Fjern
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Cards;
