import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";

import { ALREADY_REGISTERED_MS } from "../../contexts/ToastContext";
import { useAllUsers } from "../../hooks/useFresh";
import { useRequestId } from "../../hooks/useRequestId";
import { useToast } from "../../hooks/useToast";
import { useUpNext } from "../../hooks/useUpNext";
import { useScan } from "../../scanner/ScannerContext";
import { CreateDepositDocument, VippsRecipientsDocument } from "../../types";
import type { DepositMethod } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { parseDecimal } from "../../utils/decimal";
import { useCardLookup } from "../cards/useCardLookup";

/** Why this amount can't be deposited, so that nobody gets another sum than the one they typed. */
const problemWith = (amount: string) => {
  if (!amount.trim()) return "";
  const kroner = parseDecimal(amount);
  if (isNaN(kroner)) return "Skriv beløpet som et helt tall, for eksempel 1000.";
  if (!Number.isInteger(kroner)) return `Du kan bare sette inn hele kroner, ikke ${formatCurrency(kroner)}.`;
  return "";
};

export const useDeposit = () => {
  const { users = [], loading } = useAllUsers();
  const [createDeposit, { loading: depositing }] = useMutation(CreateDepositDocument);
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const amountProblem = problemWith(amount);
  /** How it was paid, and whose Vipps got it: chosen for every deposit, never remembered. */
  const [method, setMethod] = useState<DepositMethod | null>(null);
  const [vippsTo, setVippsTo] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const upNext = useUpNext();
  // For a card lookup, which can take until after it has changed
  const depositingNow = useRef(depositing);
  useEffect(() => {
    depositingNow.current = depositing;
  }, [depositing]);
  const toggleSelectedUser = (userId: string) => {
    if (depositing) upNext.setUser(userId);
    else setSelectedUser((currentUserId) => (currentUserId === userId ? "" : userId));
  };
  const filteredUsers = users.filter((user) =>
    `${user.firstName.toLowerCase()} ${user.lastName.toLowerCase()}`.includes(userQuery.toLowerCase()),
  );
  const selectedUserDetails = users.find((user) => user.id === selectedUser);
  const { showToast } = useToast();
  const { data: vippsData } = useQuery(VippsRecipientsDocument);
  const vippsRecipients = vippsData?.vippsRecipients ?? [];
  // Until the server says otherwise; it matches the backend's default
  const vippsMinimum = vippsData?.vippsMinimum ?? 200;
  const vippsTooLittle = () => showToast(`Vipps må være minst ${vippsMinimum} kr. Betal kontant i stedet.`, "danger");
  const requestId = useRequestId();
  const lookupCard = useCardLookup();

  /** A scanned card picks who is depositing. */
  useScan(async ({ code, role }) => {
    if (role === "barcode") return;
    let user;
    try {
      user = await lookupCard(code);
    } catch (error) {
      console.error("Card lookup failed", error);
      showToast("Kunne ikke slå opp kortet.", "danger");
      return;
    }
    if (!user) {
      showToast("Ukjent kort. Be en admin registrere det under Kort.", "danger");
      return;
    }
    if (depositingNow.current) upNext.setUser(user.id);
    else setSelectedUser(user.id);
    // The reader may have typed the code into the name filter
    setUserQuery("");
  });

  const onSubmit = async () => {
    if (requestId.justRenewed()) return;
    if (amountProblem) {
      showToast(amountProblem, "danger");
      return;
    }
    if (!method) {
      showToast("Velg om det ble betalt kontant eller med Vipps.", "danger");
      return;
    }
    if (method === "VIPPS" && (parseDecimal(amount) || 0) < vippsMinimum) {
      vippsTooLittle();
      return;
    }
    if (method === "VIPPS" && !vippsRecipients.some((person) => person.id === vippsTo)) {
      showToast("Velg hvem som fikk pengene på Vipps.", "danger");
      return;
    }
    // The server answers when nothing is filled in
    const amountInt = parseDecimal(amount) || 0;
    const variables = {
      userId: selectedUser,
      amount: amountInt,
      requestId: requestId.current(),
      paymentMethod: method,
      vippsRecipientId: method === "VIPPS" ? vippsTo : null,
    };
    let res;
    try {
      res = await createDeposit({ variables });
    } catch (e) {
      console.error("Deposit failed", e);
      showToast(`Kunne ikke sette inn penger. Prøv igjen.${upNext.drop()}`, "danger");
      return;
    }
    const next = upNext.take();

    if (res.data?.createDeposit?.__typename === "CreateDepositSuccess") {
      const { transaction } = res.data.createDeposit;
      showToast(
        `${transaction.user.firstName} har satt inn ${formatCurrency(Number(transaction.amount))} kr. Ny saldo er ${formatCurrency(Number(transaction.user.profile?.balance))} kr.`,
      );
      reset(next.userId);
      return;
    }
    if (res.data?.createDeposit?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(res.data.createDeposit.message, "danger", ALREADY_REGISTERED_MS);
      reset(next.userId);
      return;
    }
    if (res.data?.createDeposit?.__typename === "FormErrors") {
      showToast(res.data?.createDeposit.message, "danger");
      return;
    }
    if (res.data?.createDeposit?.__typename === "AboveMaxSaldo") {
      showToast(
        `${res.data.createDeposit.message}. Ny saldo ville vært ${formatCurrency(res.data.createDeposit.above)} kr mer enn maksimalt ${formatCurrency(res.data.createDeposit.maxSaldo)} kr.`,
        "danger",
      );
    }
  };
  const reset = (nextUser = "") => {
    setSelectedUser(nextUser);
    setAmount("");
    setMethod(null);
    setVippsTo("");
    setUserQuery("");
    requestId.renew();
  };

  return {
    loading,
    selectedUser,
    toggleSelectedUser,
    amount,
    setAmount,
    amountProblem,
    method,
    chooseMethod: (next: DepositMethod) => {
      if (next === "VIPPS" && amount.trim() && (parseDecimal(amount) || 0) < vippsMinimum) {
        vippsTooLittle();
        return;
      }
      setMethod(next);
      if (next === "KONTANT") setVippsTo("");
    },
    vippsTo,
    setVippsTo,
    vippsRecipients,
    userQuery,
    setUserQuery,
    filteredUsers,
    selectedUserDetails,
    reset: () => {
      if (!depositing) reset();
    },
    onSubmit,
    depositing,
  };
};
