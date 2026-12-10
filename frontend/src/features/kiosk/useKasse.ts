import { useMutation, useQuery } from "@apollo/client/react";
import { useState } from "react";

import { appendDigit, depositAllowed, depositRoom, suggestedTopUp } from "./deposit";
import { IDLE } from "./display";
import type { DisplayBuyer, DisplayState } from "./display";
import { useDisplayPublisher } from "./useDisplayChannel";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import {
  AllProductsDocument,
  AllUsersDocument,
  CreateDepositDocument,
  CreateOrderDocument,
  KasseSettingsDocument,
  OrderLineInput,
} from "../../types";
import type { AllUsersQuery } from "../../types";
import { addLine, orderTotal, removeLine } from "../../utils/order";
import { activeUserFilter } from "../../utils/users";
import { useCardLookup } from "../cards/useCardLookup";

export const EXTERNAL = "external";
// Until the server says otherwise; matches the backend's default
const FALLBACK_SALDO_MAX = 1000;

export type KasseTab = "sale" | "deposit";
type User = AllUsersQuery["allUsers"][number];

export const fullName = (user: Pick<User, "firstName" | "lastName">) => `${user.firstName} ${user.lastName}`.trim();
export const balanceOf = (user?: Pick<User, "profile"> | null) => Number(user?.profile?.balance) || 0;

const displayBuyer = (user: User | undefined, balance?: number): DisplayBuyer | null =>
  user ? { firstName: user.firstName, fullName: fullName(user), balance: balance ?? balanceOf(user) } : null;

export const useKasse = () => {
  const { showToast } = useToast();
  const lookupCard = useCardLookup();

  const [tab, setTab] = useState<KasseTab>("sale");
  const [selectedUser, setSelectedUser] = useState("");
  const [order, setOrder] = useState<OrderLineInput[]>([]);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [amount, setAmount] = useState("");
  /** Set when a deposit was started because a purchase lacked money; the sale continues after it. */
  const [returnToSale, setReturnToSale] = useState(false);
  /** The low-balance prompt, with how much the purchase lacks. */
  const [lacking, setLacking] = useState<number | null>(null);
  const [confirmingDeposit, setConfirmingDeposit] = useState(false);

  const { data: usersData, loading: usersLoading } = useQuery(AllUsersDocument);
  const { data: productsData, loading: productsLoading } = useQuery(AllProductsDocument);
  const { data: settingsData } = useQuery(KasseSettingsDocument);
  const [createOrder, { loading: buying }] = useMutation(CreateOrderDocument);
  const [createDeposit, { loading: depositing }] = useMutation(CreateDepositDocument);

  const allUsers = usersData?.allUsers ?? [];
  const allProducts = productsData?.allProducts ?? [];
  const saldoMax = settingsData?.saldoMax ?? FALLBACK_SALDO_MAX;

  const isExternal = selectedUser === EXTERNAL;
  const buyer = allUsers.find((user) => user.id === selectedUser);
  const balance = balanceOf(buyer);
  const total = orderTotal(allProducts, order, isExternal);
  const shortBy = buyer && !isExternal ? Math.max(0, total - balance) : 0;

  // People who scanned a card, and products in the order, show even when hidden as inactive
  const users = [...allUsers]
    .filter((user) => showAllUsers || activeUserFilter(user) || user.id === selectedUser)
    .sort((a, b) => fullName(a).localeCompare(fullName(b), "nb"));
  const products = allProducts.filter(
    (product) => showAllProducts || product.active || order.some((line) => line.productId === product.id),
  );

  const depositAmount = Number(amount) || 0;
  const depositOk = !!buyer && depositAllowed(balance, depositAmount, saldoMax);

  const lines = order.flatMap((line) => {
    const product = allProducts.find((product) => product.id === line.productId);
    if (!product) return [];
    const price = Number(isExternal ? product.salePriceExt : product.salePriceInt);
    return [{ product, amount: line.amount, sum: line.amount * price }];
  });

  const liveDisplay = (): DisplayState => {
    if (tab === "deposit") {
      return buyer ? { kind: "deposit", buyer: displayBuyer(buyer)!, amount: depositAmount } : IDLE;
    }
    if (!selectedUser && order.length === 0) return IDLE;
    return {
      kind: "sale",
      buyer: displayBuyer(buyer),
      external: isExternal,
      lines: lines.map(({ product, amount, sum }) => ({ name: product.name, amount, sum })),
      total,
    };
  };
  const announce = useDisplayPublisher(liveDisplay());

  const resetSale = () => {
    setOrder([]);
    setSelectedUser("");
    setReturnToSale(false);
  };

  const switchTab = (next: KasseTab) => {
    setTab(next);
    setReturnToSale(false);
    if (next === "deposit" && isExternal) setSelectedUser("");
  };

  const chooseUser = (userId: string) => setSelectedUser(userId);
  const clearUser = () => setSelectedUser("");
  const addProduct = (productId: string) => setOrder((current) => addLine(current, productId));
  const removeProduct = (productId: string) => setOrder((current) => removeLine(current, productId));

  const buy = async () => {
    if (!selectedUser) {
      showToast("Velg hvem som kjøper, eller Ekstern.", "danger");
      return;
    }
    if (order.length === 0) {
      showToast("Legg til varer først.", "danger");
      return;
    }
    let response;
    try {
      const result = await createOrder({ variables: { customerId: selectedUser, isExternal, orderLines: order } });
      response = result.data?.createOrder;
    } catch (error) {
      console.error("Purchase failed", error);
      showToast("Kunne ikke registrere kjøpet. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "InsufficientFunds") {
      setLacking(response.amountLacking);
      return;
    }
    if (response?.__typename === "FormErrors") {
      showToast(response.message, "danger");
      return;
    }
    if (response?.__typename === "CreateOrderSuccess") {
      const customer = response.order.customer;
      const newBalance = customer?.profile ? Number(customer.profile.balance) : undefined;
      announce({ kind: "sold", buyer: isExternal ? null : displayBuyer(buyer, newBalance), total });
      showToast(isExternal ? "Solgt til Ekstern." : `Solgt til ${buyer ? fullName(buyer) : "kunden"}.`);
      resetSale();
    }
  };

  /** From the low-balance prompt: deposit for the buyer, then carry on with the same order. */
  const startTopUp = () => {
    setTab("deposit");
    setAmount(String(suggestedTopUp(lacking ?? shortBy)));
    setReturnToSale(true);
    setLacking(null);
  };

  const typeDigit = (digit: string) => setAmount((current) => appendDigit(current, digit));
  const eraseDigit = () => setAmount((current) => current.slice(0, -1));

  const requestDeposit = () => {
    if (!buyer) {
      showToast("Velg hvem som setter inn penger.", "danger");
      return;
    }
    if (!depositOk) {
      showToast(`${buyer.firstName} kan sette inn opptil ${depositRoom(balance, saldoMax)} kr.`, "danger");
      return;
    }
    setConfirmingDeposit(true);
  };

  const deposit = async () => {
    setConfirmingDeposit(false);
    if (!buyer) return;
    let response;
    try {
      const result = await createDeposit({ variables: { userId: buyer.id, amount: depositAmount } });
      response = result.data?.createDeposit;
    } catch (error) {
      console.error("Deposit failed", error);
      showToast("Kunne ikke sette inn penger. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "AboveMaxSaldo") {
      showToast(`Saldoen kan ikke bli over ${response.maxSaldo} kr.`, "danger");
      return;
    }
    if (response?.__typename === "FormErrors") {
      showToast(response.message, "danger");
      return;
    }
    if (response?.__typename === "CreateDepositSuccess") {
      const newBalance = Number(response.transaction.user.profile?.balance);
      announce({ kind: "deposited", buyer: displayBuyer(buyer, newBalance)!, amount: depositAmount });
      setAmount("");
      if (returnToSale) {
        showToast(`Satt inn ${depositAmount} kr. Trykk Kjøp for å fullføre.`);
        setTab("sale");
        setReturnToSale(false);
      } else {
        showToast(`Satt inn ${depositAmount} kr for ${fullName(buyer)}.`);
        setSelectedUser("");
      }
    }
  };

  /** A barcode adds a product (switching to the sale), a card picks the person. */
  useScan(async ({ code, role }) => {
    if (role !== "nfc") {
      const barcode = normalizeScan(code);
      const product = allProducts.find((product) => product.barcode && product.barcode === barcode);
      if (product) {
        if (tab !== "sale") switchTab("sale");
        addProduct(product.id);
        return;
      }
      if (role === "barcode") {
        showToast(`Fant ingen vare med strekkoden ${code}.`, "danger");
        return;
      }
    }
    let user;
    try {
      user = await lookupCard(code);
    } catch (error) {
      console.error("Card lookup failed", error);
      showToast("Kunne ikke slå opp kortet.", "danger");
      return;
    }
    if (!user) {
      showToast(role === "nfc" ? "Ukjent kort." : `Ukjent kort eller strekkode: ${code}`, "danger");
      return;
    }
    setSelectedUser(user.id);
  });

  return {
    loading: usersLoading || productsLoading,
    tab,
    switchTab,
    users,
    showAllUsers,
    setShowAllUsers,
    products,
    showAllProducts,
    setShowAllProducts,
    selectedUser,
    chooseUser,
    clearUser,
    isExternal,
    buyer,
    balance,
    order,
    lines,
    total,
    shortBy,
    addProduct,
    removeProduct,
    resetSale,
    buy,
    buying,
    lacking,
    dismissLacking: () => setLacking(null),
    startTopUp,
    amount,
    depositAmount,
    setAmount,
    typeDigit,
    eraseDigit,
    room: depositRoom(balance, saldoMax),
    depositOk,
    returnToSale,
    requestDeposit,
    confirmingDeposit,
    cancelDeposit: () => setConfirmingDeposit(false),
    deposit,
    depositing,
  };
};
