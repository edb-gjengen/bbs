import { useMutation, useQuery } from "@apollo/client/react";
import { useState } from "react";

import { appendDigit, depositAllowed, depositRoom, suggestedTopUp } from "./deposit";
import { IDLE } from "./display";
import type { DisplayBuyer, DisplayState } from "./display";
import { useDisplayPublisher } from "./useDisplayChannel";
import { ALREADY_REGISTERED_MS } from "../../contexts/ToastContext";
import { useRequestId } from "../../hooks/useRequestId";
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
import type { AllUsersQuery, PaymentMethod } from "../../types";
import { addBong, addLine, priceOrder, removeBong, removeLine } from "../../utils/order";
import { activeUserFilter, isOldTimer } from "../../utils/users";
import { useCardLookup } from "../cards/useCardLookup";

export const EXTERNAL = "external";

const SOLD_WITH: Record<PaymentMethod, string> = {
  SALDO: "",
  KONTANT: ", betalt kontant",
  VIPPS: ", betalt med Vipps",
  BONG: ", betalt med bong",
};
// Until the server says otherwise; matches the backend's default
const FALLBACK_SALDO_MAX = 1000;
const FALLBACK_BONG_VALUE = 50;

/** Paid at the bar rather than from the balance: confirmed by hand once the money is there. */
export type PaidOnTheSpot = "KONTANT" | "VIPPS";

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
  /** Cash or Vipps being paid, waiting for the kasse to confirm it; with the cash handed over, if entered. */
  const [paying, setPaying] = useState<PaidOnTheSpot | null>(null);
  const [received, setReceived] = useState<number | null>(null);

  const { data: usersData, loading: usersLoading } = useQuery(AllUsersDocument);
  const { data: productsData, loading: productsLoading } = useQuery(AllProductsDocument);
  // The bong value is changed in the Django admin; a minute later the open kasse has it too
  const { data: settingsData } = useQuery(KasseSettingsDocument, { pollInterval: 60_000 });
  const orderRequestId = useRequestId();
  const depositRequestId = useRequestId();
  const [createOrder, { loading: buying }] = useMutation(CreateOrderDocument);
  const [createDeposit, { loading: depositing }] = useMutation(CreateDepositDocument);

  const allUsers = usersData?.allUsers ?? [];
  const allProducts = productsData?.allProducts ?? [];
  const saldoMax = settingsData?.saldoMax ?? FALLBACK_SALDO_MAX;
  const bongValue = settingsData?.bongValue ?? FALLBACK_BONG_VALUE;

  const isExternal = selectedUser === EXTERNAL;
  const buyer = allUsers.find((user) => user.id === selectedUser);
  const balance = balanceOf(buyer);
  const { lines, total, bongSum, toPay } = priceOrder(allProducts, order, isExternal, bongValue);
  const shortBy = buyer && !isExternal ? Math.max(0, toPay - balance) : 0;

  // Someone with no money can't buy, but is just who may be about to make a deposit
  const isOffered = (user: User) => (tab === "deposit" ? !isOldTimer(user) : activeUserFilter(user));
  // People who scanned a card, and products in the order, show even when hidden as inactive
  const users = [...allUsers]
    .filter((user) => showAllUsers || isOffered(user) || user.id === selectedUser)
    .sort((a, b) => fullName(a).localeCompare(fullName(b), "nb"));
  const products = allProducts.filter(
    (product) => showAllProducts || product.active || order.some((line) => line.productId === product.id),
  );

  const depositAmount = Number(amount) || 0;
  const depositOk = !!buyer && depositAllowed(balance, depositAmount, saldoMax);

  const liveDisplay = (): DisplayState => {
    if (tab === "deposit") {
      return buyer ? { kind: "deposit", buyer: displayBuyer(buyer)!, amount: depositAmount } : IDLE;
    }
    if (paying) return { kind: "pay", buyer: displayBuyer(buyer), method: paying, amount: toPay, received };
    if (!selectedUser && order.length === 0) return IDLE;
    return {
      kind: "sale",
      buyer: displayBuyer(buyer),
      external: isExternal,
      lines: lines.map(({ product, amount, bonger, sum }) => ({ name: product.name, amount, bonger, sum })),
      total,
      bongSum,
      toPay,
    };
  };
  const announce = useDisplayPublisher(liveDisplay());

  const resetSale = () => {
    setOrder([]);
    setSelectedUser("");
    setReturnToSale(false);
    orderRequestId.renew();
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
  const addBongTo = (productId: string) => setOrder((current) => addBong(current, productId));
  const removeBongFrom = (productId: string) => setOrder((current) => removeBong(current, productId));

  const readyToSell = () => {
    if (!selectedUser) {
      showToast("Velg hvem som kjøper, eller Ekstern.", "danger");
      return false;
    }
    if (order.length === 0) {
      showToast("Legg til varer først.", "danger");
      return false;
    }
    return true;
  };

  /**
   * Pays the order: from the balance at once, or in cash or by Vipps once the kasse confirms the money is there.
   * When bonger cover all of it, there is nothing to wait for.
   */
  const checkout = (method: PaymentMethod) => {
    if (orderRequestId.justRenewed() || !readyToSell()) return;
    setLacking(null);
    if ((method === "KONTANT" || method === "VIPPS") && toPay > 0) {
      setReceived(null);
      setPaying(method);
      return;
    }
    void sell(method);
  };

  const cancelPayment = () => {
    setPaying(null);
    setReceived(null);
  };

  const confirmPayment = () => {
    if (paying) void sell(paying);
  };

  const sell = async (method: PaymentMethod) => {
    const change = method === "KONTANT" && received !== null ? Math.max(0, received - toPay) : null;
    let response;
    try {
      const result = await createOrder({
        variables: {
          customerId: selectedUser,
          isExternal,
          orderLines: order,
          paymentMethod: method,
          requestId: orderRequestId.current(),
        },
      });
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
    if (response?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(response.message, "danger", ALREADY_REGISTERED_MS);
      cancelPayment();
      resetSale();
      return;
    }
    if (response?.__typename === "FormErrors") {
      cancelPayment();
      showToast(response.message, "danger");
      return;
    }
    if (response?.__typename === "CreateOrderSuccess") {
      const { customer, paymentMethod } = response.order;
      const newBalance = customer?.profile ? Number(customer.profile.balance) : undefined;
      announce({
        kind: "sold",
        buyer: isExternal ? null : displayBuyer(buyer, newBalance),
        total: Number(response.order.orderSum),
        paidWith: paymentMethod,
        change,
      });
      const who = isExternal ? "Ekstern" : buyer ? fullName(buyer) : "kunden";
      showToast(`Solgt til ${who}${SOLD_WITH[paymentMethod]}.`);
      cancelPayment();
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
      const result = await createDeposit({
        variables: { userId: buyer.id, amount: depositAmount, requestId: depositRequestId.current() },
      });
      response = result.data?.createDeposit;
    } catch (error) {
      console.error("Deposit failed", error);
      showToast("Kunne ikke sette inn penger. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(response.message, "danger", ALREADY_REGISTERED_MS);
      setAmount("");
      depositRequestId.renew();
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
      depositRequestId.renew();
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
    bongSum,
    toPay,
    bongValue,
    shortBy,
    addProduct,
    removeProduct,
    addBong: addBongTo,
    removeBong: removeBongFrom,
    resetSale,
    checkout,
    buying,
    paying,
    received,
    setReceived,
    cancelPayment,
    confirmPayment,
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
