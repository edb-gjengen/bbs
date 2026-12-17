import { useMutation, useQuery } from "@apollo/client/react";
import { useEffect, useRef, useState } from "react";

import { ALREADY_REGISTERED_MS } from "../../contexts/ToastContext";
import { useAllProducts, useAllUsers } from "../../hooks/useFresh";
import { useRequestId } from "../../hooks/useRequestId";
import { useToast } from "../../hooks/useToast";
import { useUpNext } from "../../hooks/useUpNext";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { CreateDepositDocument, CreateOrderDocument, KasseSettingsDocument, OrderLineInput } from "../../types";
import type { AllUsersQuery, DepositMethod, PaymentMethod } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { addBong, addLine, beyondStock, priceOrder, removeBong, removeLine, toOre } from "../../utils/order";
import { activeUserFilter, isOldTimer } from "../../utils/users";
import { useCardLookup } from "../cards/useCardLookup";
import { appendDigit, depositAllowed, depositRoom, suggestedTopUp } from "./deposit";
import { IDLE } from "./display";
import type { DisplayBuyer, DisplayState } from "./display";
import { useDisplayPublisher } from "./useDisplayChannel";

export const EXTERNAL = "external";

const SOLD_WITH: Record<PaymentMethod, string> = {
  SALDO: "",
  KONTANT: ", betalt kontant",
  VIPPS: ", betalt med Vipps",
  BONG: ", betalt med bong",
};
// Until the server says otherwise; they match the backend's defaults
const FALLBACK_SALDO_MAX = 5000;
const FALLBACK_BONG_VALUE = 50;
const FALLBACK_VIPPS_MINIMUM = 200;
/** How often the kasse, which stays open all evening, looks for new prices, people and settings. */
const REFRESH_MS = 60_000;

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
  /** Whose Vipps got the money: chosen anew for every Vipps payment and deposit, never remembered. */
  const [vippsTo, setVippsTo] = useState("");
  /** How the deposit being confirmed was paid; chosen in the confirmation. */
  const [depositMethod, setDepositMethod] = useState<DepositMethod | null>(null);
  /** NewPerson is open. */
  const [addingPerson, setAddingPerson] = useState(false);

  // What is being paid was said out loud, so it isn't the time for new prices
  const pollInterval = paying ? 0 : REFRESH_MS;
  const { users: allUsers = [], loading: usersLoading, refetch: refetchUsers } = useAllUsers({ pollInterval });
  const {
    products: allProducts = [],
    loading: productsLoading,
    refetch: refetchProducts,
  } = useAllProducts({ pollInterval });
  const {
    data: newSettings,
    previousData: previousSettings,
    refetch: refetchSettings,
  } = useQuery(KasseSettingsDocument, { pollInterval });
  const settings = newSettings ?? previousSettings;
  const orderRequestId = useRequestId();
  const depositRequestId = useRequestId();
  const [createOrder, { loading: buying }] = useMutation(CreateOrderDocument);
  const [createDeposit, { loading: depositing }] = useMutation(CreateDepositDocument);

  const saldoMax = settings?.saldoMax ?? FALLBACK_SALDO_MAX;
  const bongValue = settings?.bongValue ?? FALLBACK_BONG_VALUE;
  const vippsMinimum = settings?.vippsMinimum ?? FALLBACK_VIPPS_MINIMUM;
  const vippsTooLittle = () => showToast(`Vipps må være minst ${vippsMinimum} kr. Betal kontant i stedet.`, "danger");
  /** Set up in the Django admin. */
  const vippsRecipients = settings?.vippsRecipients ?? [];
  const vippsRecipient = vippsRecipients.find((person) => person.id === vippsTo);
  const vippsToName = vippsRecipient ? fullName(vippsRecipient) : null;

  const upNext = useUpNext();
  const sending = buying || depositing;
  /** A dialog asks about this buyer and this amount, so neither may change under it. */
  const asking = paying !== null || lacking !== null || confirmingDeposit || addingPerson;
  // For a card lookup, which can take until after one of them has changed
  const now = useRef({ sending, asking });
  useEffect(() => {
    now.current = { sending, asking };
  }, [sending, asking]);
  const lookups = useRef(0);

  const isExternal = selectedUser === EXTERNAL;
  const buyer = allUsers.find((user) => user.id === selectedUser);
  /** Only admins have them. Until someone is chosen, prices are the external ones too. */
  const internalPrices = !!buyer?.internalPrices;
  const balance = balanceOf(buyer);
  const { lines, total, bongSum, toPay } = priceOrder(allProducts, order, !internalPrices, bongValue);
  const shortBy = buyer && !isExternal ? Math.max(0, toOre(toPay - balance)) : 0;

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
      if (!buyer) return IDLE;
      const byVipps = confirmingDeposit && depositMethod === "VIPPS";
      return {
        kind: "deposit",
        buyer: displayBuyer(buyer)!,
        amount: depositAmount,
        vippsTo: byVipps ? vippsToName : null,
      };
    }
    if (paying) {
      const to = paying === "VIPPS" ? vippsToName : null;
      return { kind: "pay", buyer: displayBuyer(buyer), method: paying, amount: toPay, received, vippsTo: to };
    }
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

  /** Starts over after a sale, with what was scanned while it was being sent. */
  const startNextSale = () => {
    resetSale();
    const { productIds, userId } = upNext.take();
    setOrder(productIds.reduce(addLine, []));
    if (userId) setSelectedUser(userId);
  };

  const switchTab = (next: KasseTab) => {
    setTab(next);
    setReturnToSale(false);
    if (next === "deposit" && isExternal) setSelectedUser("");
  };

  const chooseUser = (userId: string) => (sending ? upNext.setUser(userId) : setSelectedUser(userId));
  const addProduct = (productId: string) =>
    buying ? upNext.addProduct(productId) : setOrder((current) => addLine(current, productId));
  /** For what changes the sale or deposit itself, which is too late while it is being sent. */
  const unlessSending =
    <Args extends unknown[]>(change: (...args: Args) => void) =>
    (...args: Args) => {
      if (!sending) change(...args);
    };
  const clearUser = unlessSending(() => setSelectedUser(""));
  const removeProduct = unlessSending((productId: string) => setOrder((current) => removeLine(current, productId)));
  const addBongTo = unlessSending((productId: string) => setOrder((current) => addBong(current, productId)));
  const removeBongFrom = unlessSending((productId: string) => setOrder((current) => removeBong(current, productId)));

  const readyToSell = () => {
    if (!buyer && !isExternal) {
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
    if (method === "VIPPS" && toPay > 0 && toPay < vippsMinimum) {
      vippsTooLittle();
      return;
    }
    if ((method === "KONTANT" || method === "VIPPS") && toPay > 0) {
      setReceived(null);
      setVippsTo("");
      setPaying(method);
      return;
    }
    void sell(method);
  };

  const cancelPayment = () => {
    setPaying(null);
    setReceived(null);
    setVippsTo("");
  };

  const confirmPayment = () => {
    if (paying === "VIPPS" && !vippsRecipient) {
      showToast("Velg hvem som fikk pengene på Vipps.", "danger");
      return;
    }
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
          expectedSum: toPay.toFixed(2),
          vippsRecipientId: method === "VIPPS" ? vippsTo : null,
        },
      });
      response = result.data?.createOrder;
    } catch (error) {
      console.error("Purchase failed", error);
      showToast(`Kunne ikke registrere kjøpet. Prøv igjen.${upNext.drop()}`, "danger");
      return;
    }
    if (response?.__typename === "InsufficientFunds") {
      const dropped = upNext.drop();
      if (dropped) showToast(dropped.trim(), "danger");
      setLacking(response.amountLacking);
      return;
    }
    if (response?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(response.message, "danger", ALREADY_REGISTERED_MS);
      cancelPayment();
      startNextSale();
      return;
    }
    if (response?.__typename === "FormErrors") {
      cancelPayment();
      showToast(`${response.message}${upNext.drop()}`, "danger");
      // It may be that a price is no longer what it says here, or that the buyer has other prices
      void Promise.all([refetchProducts(), refetchUsers(), refetchSettings()]).catch(() => {});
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
      const to = paymentMethod === "VIPPS" && vippsToName ? ` til ${vippsToName}` : "";
      showToast(`Solgt til ${who}${SOLD_WITH[paymentMethod]}${to}.`);
      cancelPayment();
      startNextSale();
    }
  };

  /** From the low-balance prompt: deposit for the buyer, then carry on with the same order. */
  const startTopUp = () => {
    setTab("deposit");
    setAmount(String(suggestedTopUp(lacking ?? shortBy)));
    setReturnToSale(true);
    setLacking(null);
  };

  const typeAmount = unlessSending(setAmount);
  const typeDigit = (digit: string) => typeAmount((current) => appendDigit(current, digit));
  const eraseDigit = () => typeAmount((current) => current.slice(0, -1));

  const requestDeposit = () => {
    if (!buyer) {
      showToast("Velg hvem som setter inn penger.", "danger");
      return;
    }
    if (!depositOk) {
      showToast(
        `${buyer.firstName} kan sette inn opptil ${formatCurrency(depositRoom(balance, saldoMax))} kr.`,
        "danger",
      );
      return;
    }
    setDepositMethod(null);
    setVippsTo("");
    setConfirmingDeposit(true);
  };

  const cancelDeposit = () => {
    setConfirmingDeposit(false);
    setDepositMethod(null);
    setVippsTo("");
  };

  const deposit = async () => {
    if (!depositMethod) {
      showToast("Velg om det ble betalt kontant eller med Vipps.", "danger");
      return;
    }
    if (depositMethod === "VIPPS" && depositAmount < vippsMinimum) {
      vippsTooLittle();
      return;
    }
    if (depositMethod === "VIPPS" && !vippsRecipient) {
      showToast("Velg hvem som fikk pengene på Vipps.", "danger");
      return;
    }
    const recipient = depositMethod === "VIPPS" ? vippsTo : null;
    const paidTo = depositMethod === "VIPPS" && vippsToName ? `, med Vipps til ${vippsToName}` : ", kontant";
    cancelDeposit();
    if (!buyer) return;
    let response;
    try {
      const result = await createDeposit({
        variables: {
          userId: buyer.id,
          amount: depositAmount,
          requestId: depositRequestId.current(),
          paymentMethod: depositMethod,
          vippsRecipientId: recipient,
        },
      });
      response = result.data?.createDeposit;
    } catch (error) {
      console.error("Deposit failed", error);
      showToast(`Kunne ikke sette inn penger. Prøv igjen.${upNext.drop()}`, "danger");
      return;
    }
    const next = upNext.take();
    if (response?.__typename === "AlreadyRegistered") {
      // What was sent now is something else. Starting over keeps what did go through from being registered again.
      showToast(response.message, "danger", ALREADY_REGISTERED_MS);
      setAmount("");
      depositRequestId.renew();
      return;
    }
    if (response?.__typename === "AboveMaxSaldo") {
      showToast(`Saldoen kan ikke bli over ${formatCurrency(response.maxSaldo)} kr.`, "danger");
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
        showToast(`Satt inn ${depositAmount} kr${paidTo}. Trykk Kjøp for å fullføre.`);
        setTab("sale");
        setReturnToSale(false);
      } else {
        showToast(`Satt inn ${depositAmount} kr for ${fullName(buyer)}${paidTo}.`);
        setSelectedUser(next.userId ?? "");
      }
    }
  };

  /** A barcode adds a product (switching to the sale), a card picks the person. */
  useScan(async ({ code, role }) => {
    // NewPerson takes it, as their card
    if (addingPerson) return;
    if (asking && !sending) {
      showToast("Fullfør eller avbryt først, og skann igjen.", "danger");
      return;
    }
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
    const lookup = ++lookups.current;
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
    // Another card has been scanned since
    if (lookup !== lookups.current) return;
    if (now.current.sending) upNext.setUser(user.id);
    else if (now.current.asking) showToast("Fullfør eller avbryt først, og skann igjen.", "danger");
    else setSelectedUser(user.id);
  });

  return {
    loading: usersLoading || productsLoading,
    tab,
    switchTab,
    users,
    everyone: allUsers,
    showAllUsers,
    setShowAllUsers,
    addingPerson,
    setAddingPerson,
    products,
    showAllProducts,
    setShowAllProducts,
    selectedUser,
    chooseUser,
    clearUser,
    isExternal,
    internalPrices,
    buyer,
    balance,
    order,
    lines,
    total,
    bongSum,
    toPay,
    bongValue,
    shortBy,
    short: beyondStock(allProducts, order),
    addProduct,
    removeProduct,
    addBong: addBongTo,
    removeBong: removeBongFrom,
    resetSale: unlessSending(resetSale),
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
    setAmount: typeAmount,
    typeDigit,
    eraseDigit,
    room: depositRoom(balance, saldoMax),
    depositOk,
    returnToSale,
    requestDeposit,
    confirmingDeposit,
    cancelDeposit,
    depositMethod,
    /** Vipps below the minimum is refused here, with the reason, before the server would. */
    chooseDepositMethod: (method: DepositMethod) => {
      if (method === "VIPPS" && depositAmount < vippsMinimum) {
        vippsTooLittle();
        return;
      }
      setDepositMethod(method);
      if (method === "KONTANT") setVippsTo("");
    },
    vippsRecipients,
    vippsTo,
    setVippsTo,
    deposit,
    depositing,
  };
};
