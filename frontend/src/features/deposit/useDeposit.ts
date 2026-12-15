import { useMutation, useQuery } from "@apollo/client/react";
import { useState } from "react";

import { ALREADY_REGISTERED_MS } from "../../contexts/ToastContext";
import { useRequestId } from "../../hooks/useRequestId";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { AllUsersDocument, CreateDepositDocument } from "../../types";
import { useCardLookup } from "../cards/useCardLookup";

export const useDeposit = () => {
  const { data, loading } = useQuery(AllUsersDocument);
  const [createDeposit, { loading: depositing }] = useMutation(CreateDepositDocument);
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const toggleSelectedUser = (userId: string) => {
    setSelectedUser((currentUserId) => (currentUserId === userId ? "" : userId));
  };
  const filteredUsers = (data?.allUsers || []).filter((user) =>
    `${user.firstName.toLowerCase()} ${user.lastName.toLowerCase()}`.includes(userQuery.toLowerCase()),
  );
  const selectedUserDetails = data?.allUsers.find((user) => user.id === selectedUser);
  const { showToast } = useToast();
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
    setSelectedUser(user.id);
    // The reader may have typed the code into the name filter
    setUserQuery("");
  });

  const onSubmit = async () => {
    if (requestId.justRenewed()) return;
    const amountInt = parseInt(amount, 10) || 0;
    const variables = { userId: selectedUser, amount: amountInt, requestId: requestId.current() };
    let res;
    try {
      res = await createDeposit({ variables });
    } catch (e) {
      console.error("Deposit failed", e);
      showToast("Kunne ikke sette inn penger. Prøv igjen.", "danger");
      return;
    }

    if (res.data?.createDeposit?.__typename === "CreateDepositSuccess") {
      const { transaction } = res.data.createDeposit;
      showToast(
        `${transaction.user.firstName} har satt inn ${transaction.amount}. Ny saldo er ${transaction.user.profile?.balance}.`,
      );
      reset();
      return;
    }
    if (res.data?.createDeposit?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(res.data.createDeposit.message, "danger", ALREADY_REGISTERED_MS);
      reset();
      return;
    }
    if (res.data?.createDeposit?.__typename === "FormErrors") {
      showToast(res.data?.createDeposit.message, "danger");
      return;
    }
    if (res.data?.createDeposit?.__typename === "AboveMaxSaldo") {
      showToast(
        `${res.data.createDeposit.message}. Ny saldo ville vært ${res.data.createDeposit.above} mer enn maksimalt ${res.data.createDeposit.maxSaldo}.`,
        "danger",
      );
    }
  };
  const reset = () => {
    setSelectedUser("");
    setAmount("");
    setUserQuery("");
    requestId.renew();
  };

  return {
    loading,
    selectedUser,
    toggleSelectedUser,
    amount,
    setAmount,
    userQuery,
    setUserQuery,
    filteredUsers,
    selectedUserDetails,
    reset,
    onSubmit,
    depositing,
  };
};
