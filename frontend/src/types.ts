import { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** Date (isoformat) */
  Date: { input: string; output: string; }
  /** Date with time (isoformat) */
  DateTime: { input: string; output: string; }
  /** Decimal (fixed-point) */
  Decimal: { input: string; output: string; }
  /** The `JSON` scalar type represents JSON values as specified by [ECMA-404](https://ecma-international.org/wp-content/uploads/ECMA-404_2nd_edition_december_2017.pdf). */
  JSON: { input: unknown; output: Array<{ name: string; count: number }>; }
  UUID: { input: string; output: string; }
};

export type SchemaAboveMaxSaldo = SchemaError & {
  __typename?: 'AboveMaxSaldo';
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
  maxSaldo: Scalars['Float']['output'];
  above: Scalars['Float']['output'];
};

/** The request ID was used before, for something else. That went through, and nothing more was registered. */
export type SchemaAlreadyRegistered = SchemaError & {
  __typename?: 'AlreadyRegistered';
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
};

export type SchemaCard = {
  __typename?: 'Card';
  id: Scalars['ID']['output'];
  uid: Scalars['String']['output'];
  label: Scalars['String']['output'];
  created: Scalars['DateTime']['output'];
  user: SchemaUser;
};

/** A country, by its ISO 3166-1 code, with its name in Norwegian and its flag. */
export type SchemaCountry = {
  __typename?: 'Country';
  code: Scalars['String']['output'];
  name: Scalars['String']['output'];
  /** The flag as an emoji. */
  flag: Scalars['String']['output'];
};

export type SchemaCreateDepositResponse = SchemaCreateDepositSuccess | SchemaAboveMaxSaldo | SchemaAlreadyRegistered | SchemaFormErrors;

export type SchemaCreateDepositSuccess = {
  __typename?: 'CreateDepositSuccess';
  transaction: SchemaTransaction;
};

export type SchemaCreateInventoryTransactionResponse = SchemaCreateInventoryTransactionSuccess | SchemaFormErrors;

export type SchemaCreateInventoryTransactionSuccess = {
  __typename?: 'CreateInventoryTransactionSuccess';
  inventoryTransaction: SchemaInventoryTransaction;
};

export type SchemaCreateOrderResponse = SchemaCreateOrderSuccess | SchemaInsufficientFunds | SchemaAlreadyRegistered | SchemaFormErrors;

export type SchemaCreateOrderSuccess = {
  __typename?: 'CreateOrderSuccess';
  order: SchemaOrder;
};

export type SchemaCreateProductResponse = SchemaCreateProductSuccess | SchemaFormErrors;

export type SchemaCreateProductSuccess = {
  __typename?: 'CreateProductSuccess';
  product: SchemaProduct;
};

export type SchemaDeleteCardResponse = SchemaDeleteCardSuccess | SchemaFormErrors;

export type SchemaDeleteCardSuccess = {
  __typename?: 'DeleteCardSuccess';
  id: Scalars['ID']['output'];
};

/** How a deposit was paid. */
export enum SchemaDepositMethod {
  Kontant = 'KONTANT',
  Vipps = 'VIPPS'
}

export type SchemaError = {
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
};

export type SchemaFieldError = SchemaError & {
  __typename?: 'FieldError';
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
  field: Scalars['String']['output'];
};

export type SchemaFormErrors = {
  __typename?: 'FormErrors';
  fields: Array<SchemaFieldError>;
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
};

export type SchemaInsufficientFunds = SchemaError & {
  __typename?: 'InsufficientFunds';
  message: Scalars['String']['output'];
  error: Scalars['Boolean']['output'];
  amountLacking: Scalars['Float']['output'];
};

export type SchemaInventoryReport = {
  __typename?: 'InventoryReport';
  products: Array<SchemaInventoryReportProduct>;
  inventoryPurchases: Scalars['Decimal']['output'];
  productSales: Scalars['Decimal']['output'];
  deposits: Scalars['Decimal']['output'];
  /** Paid for orders in the period, by any method. */
  orderPurchases: Scalars['Decimal']['output'];
  /** Paid from people's balances in the period. */
  balancePurchases: Scalars['Decimal']['output'];
  /** Paid in cash in the period. */
  cashSales: Scalars['Decimal']['output'];
  /** Paid by Vipps in the period. */
  vippsSales: Scalars['Decimal']['output'];
  /** What came in by Vipps in the period, orders and deposits, by whose Vipps it went to. */
  vippsByRecipient: Array<SchemaVippsRecipientTotal>;
  /** Bonger taken in the period. */
  bonger: Scalars['Int']['output'];
  /** What the bonger taken in the period paid for. */
  bongSum: Scalars['Decimal']['output'];
  /** What people had on their balances at the start. */
  balanceAtStart: Scalars['Decimal']['output'];
  balanceAtEnd: Scalars['Decimal']['output'];
};

export type SchemaInventoryReportProduct = {
  __typename?: 'InventoryReportProduct';
  productId: Scalars['ID']['output'];
  productName: Scalars['String']['output'];
  purchaseUnits: Scalars['Int']['output'];
  purchaseValue: Scalars['Decimal']['output'];
  salesUnits: Scalars['Int']['output'];
  salesValue: Scalars['Decimal']['output'];
};

export type SchemaInventoryTransaction = {
  __typename?: 'InventoryTransaction';
  id: Scalars['ID']['output'];
  /** Who registered it. */
  user: SchemaUser;
  boughtBy: SchemaUser;
  boughtOn: Scalars['Date']['output'];
  product: SchemaProduct;
  amount: Scalars['Int']['output'];
  unitPrice: Scalars['Decimal']['output'];
  packSize: Scalars['Int']['output'];
  comment: Scalars['String']['output'];
  /** When it was registered. */
  created: Scalars['DateTime']['output'];
};

export type SchemaInventoryTransactionInput = {
  productId: Scalars['ID']['input'];
  /** Units, not packs. */
  amount: Scalars['Int']['input'];
  unitPrice: Scalars['Decimal']['input'];
  comment?: Scalars['String']['input'];
  /** How many units came in each pack, 1 if bought singly. */
  packSize?: Scalars['Int']['input'];
  /** The person registering it. The app has no login, so they choose themselves. */
  registeredById: Scalars['ID']['input'];
  /** The person who bought it, by default the one registering it. */
  boughtById?: InputMaybe<Scalars['ID']['input']>;
  /** The day it was bought, by default today. */
  boughtOn?: InputMaybe<Scalars['Date']['input']>;
};

export type SchemaInventoryTransactionOrdering =
  { created: SchemaOrdering; };

export enum SchemaMenuGroup {
  Ol = 'OL',
  Cider = 'CIDER',
  Vin = 'VIN',
  Sprit = 'SPRIT',
  Alkoholfritt = 'ALKOHOLFRITT',
  Snacks = 'SNACKS',
  Snus = 'SNUS'
}

/** The order of the products on the menu. */
export enum SchemaMenuSort {
  Price = 'PRICE',
  Name = 'NAME'
}

export type SchemaMutation = {
  __typename?: 'Mutation';
  createInventoryTransaction: SchemaCreateInventoryTransactionResponse;
  /** Give a product a barcode, or remove it with an empty barcode. */
  setProductBarcode: SchemaSetProductBarcodeResponse;
  /** Create a product. It isn't for sale until there is some in stock, which an inventory transaction sees to, unless it is always in stock. */
  createProduct: SchemaCreateProductResponse;
  /** Change a product. Its stock changes only by inventory transactions and sales. The picture stays unless a new one is given or remove_image is set. */
  updateProduct: SchemaUpdateProductResponse;
  createOrder: SchemaCreateOrderResponse;
  createDeposit: SchemaCreateDepositResponse;
  /** Create a person, with their card if card_uid is given. They can do without an email. Nobody else may have the same name. When the card can't be registered, the person isn't created either. */
  createUser: SchemaUser;
  /** Connect a card to a person. */
  registerCard: SchemaRegisterCardResponse;
  /** Remove a card from its owner. */
  deleteCard: SchemaDeleteCardResponse;
};


export type SchemaMutationCreateInventoryTransactionArgs = {
  data: SchemaInventoryTransactionInput;
};


export type SchemaMutationSetProductBarcodeArgs = {
  productId: Scalars['ID']['input'];
  barcode: Scalars['String']['input'];
  replace?: Scalars['Boolean']['input'];
};


export type SchemaMutationCreateProductArgs = {
  data: SchemaProductInput;
};


export type SchemaMutationUpdateProductArgs = {
  id: Scalars['ID']['input'];
  data: SchemaProductInput;
  active: Scalars['Boolean']['input'];
  removeImage?: Scalars['Boolean']['input'];
};


export type SchemaMutationCreateOrderArgs = {
  customerId: Scalars['ID']['input'];
  orderLines: Array<SchemaOrderLineInput>;
  isExternal?: Scalars['Boolean']['input'];
  paymentMethod?: InputMaybe<SchemaPaymentMethod>;
  requestId?: InputMaybe<Scalars['UUID']['input']>;
  expectedSum?: InputMaybe<Scalars['Decimal']['input']>;
  vippsRecipientId?: InputMaybe<Scalars['ID']['input']>;
};


export type SchemaMutationCreateDepositArgs = {
  userId: Scalars['ID']['input'];
  amount: Scalars['Int']['input'];
  requestId?: InputMaybe<Scalars['UUID']['input']>;
  paymentMethod?: InputMaybe<SchemaDepositMethod>;
  vippsRecipientId?: InputMaybe<Scalars['ID']['input']>;
};


export type SchemaMutationCreateUserArgs = {
  input: SchemaUserInput;
  cardUid?: Scalars['String']['input'];
  cardLabel?: Scalars['String']['input'];
};


export type SchemaMutationRegisterCardArgs = {
  uid: Scalars['String']['input'];
  userId: Scalars['ID']['input'];
  label?: Scalars['String']['input'];
};


export type SchemaMutationDeleteCardArgs = {
  cardId: Scalars['ID']['input'];
};

export type SchemaOffsetPaginationInput = {
  offset?: Scalars['Int']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
};

export type SchemaOrder = {
  __typename?: 'Order';
  id: Scalars['ID']['output'];
  customer?: Maybe<SchemaUser>;
  orderSum: Scalars['Decimal']['output'];
  bongSum: Scalars['Decimal']['output'];
  created: Scalars['DateTime']['output'];
  orderlines: Array<SchemaOrderLine>;
  isExternal: Scalars['Boolean']['output'];
  /** Whose Vipps the money went to, when it was paid by Vipps. */
  vippsRecipient?: Maybe<SchemaUser>;
  paymentMethod: SchemaPaymentMethod;
};

export type SchemaOrderLine = {
  __typename?: 'OrderLine';
  id: Scalars['ID']['output'];
  order: SchemaOrder;
  product: SchemaProduct;
  amount: Scalars['Int']['output'];
  unitPrice: Scalars['Decimal']['output'];
  bonger: Scalars['Int']['output'];
};

export type SchemaOrderLineInput = {
  productId: Scalars['ID']['input'];
  amount: Scalars['Int']['input'];
  /** How many of the units are paid with a bong. */
  bonger?: Scalars['Int']['input'];
};

export type SchemaOrderOrdering =
  { created: SchemaOrdering; };

export type SchemaOrderStats = {
  __typename?: 'OrderStats';
  yearly: Array<SchemaOrderStatsByTime>;
  monthly: Array<SchemaOrderStatsByTime>;
  daily: Array<SchemaOrderStatsByTime>;
  hourly: Array<SchemaOrderStatsByTime>;
};

export type SchemaOrderStatsByTime = {
  __typename?: 'OrderStatsByTime';
  period: Scalars['Int']['output'];
  count: Scalars['String']['output'];
};

export enum SchemaOrdering {
  Asc = 'ASC',
  AscNullsFirst = 'ASC_NULLS_FIRST',
  AscNullsLast = 'ASC_NULLS_LAST',
  Desc = 'DESC',
  DescNullsFirst = 'DESC_NULLS_FIRST',
  DescNullsLast = 'DESC_NULLS_LAST'
}

/** How an order was paid. Bonger can also pay part of an order of another kind. */
export enum SchemaPaymentMethod {
  Saldo = 'SALDO',
  Kontant = 'KONTANT',
  Vipps = 'VIPPS',
  Bong = 'BONG'
}

export type SchemaPoint = {
  __typename?: 'Point';
  x: Scalars['String']['output'];
  y: Scalars['Int']['output'];
};

export type SchemaProduct = {
  __typename?: 'Product';
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  imageUrl: Scalars['String']['output'];
  barcode: Scalars['String']['output'];
  salePriceInt: Scalars['Decimal']['output'];
  salePriceExt: Scalars['Decimal']['output'];
  volumeLiter?: Maybe<Scalars['Decimal']['output']>;
  alcoholPercent?: Maybe<Scalars['Decimal']['output']>;
  active: Scalars['Boolean']['output'];
  inventoryAmount: Scalars['Int']['output'];
  /** For what is poured, like shots: its stock isn't counted, and it never sells out. */
  alwaysInStock: Scalars['Boolean']['output'];
  updated: Scalars['DateTime']['output'];
  wholesaleUnitPrice: Scalars['Decimal']['output'];
  /** Nothing for what is always in stock. */
  wholesaleValue: Scalars['Decimal']['output'];
  /** How many units each person has bought, between two days if given, both included. */
  userCounts: Scalars['JSON']['output'];
  /** Where the product comes from, if that has been set. */
  country?: Maybe<SchemaCountry>;
  /** Can, bottle, shot and so on, if that has been set. */
  productType?: Maybe<SchemaProductType>;
  /** Beer, cider and so on, if that has been set. */
  menuGroup?: Maybe<SchemaMenuGroup>;
};


export type SchemaProductUserCountsArgs = {
  start?: InputMaybe<Scalars['Date']['input']>;
  end?: InputMaybe<Scalars['Date']['input']>;
};

export type SchemaProductFilter = {
  id?: InputMaybe<Scalars['ID']['input']>;
  active?: InputMaybe<Scalars['Boolean']['input']>;
  AND?: InputMaybe<SchemaProductFilter>;
  OR?: InputMaybe<SchemaProductFilter>;
  NOT?: InputMaybe<SchemaProductFilter>;
  DISTINCT?: InputMaybe<Scalars['Boolean']['input']>;
};

export type SchemaProductInput = {
  name: Scalars['String']['input'];
  salePriceInt: Scalars['Decimal']['input'];
  salePriceExt: Scalars['Decimal']['input'];
  productType?: InputMaybe<SchemaProductType>;
  menuGroup?: InputMaybe<SchemaMenuGroup>;
  volumeLiter?: InputMaybe<Scalars['Decimal']['input']>;
  alcoholPercent?: InputMaybe<Scalars['Decimal']['input']>;
  /** ISO 3166-1 code, or empty if it isn't known. */
  country?: Scalars['String']['input'];
  barcode?: Scalars['String']['input'];
  /** A JPEG, PNG or WebP file, in base64. */
  image?: Scalars['String']['input'];
  /** For what is poured, like shots. It is for sale at once, and never sells out. */
  alwaysInStock?: Scalars['Boolean']['input'];
};

export type SchemaProductNotFound = {
  __typename?: 'ProductNotFound';
  message: Scalars['String']['output'];
};

export type SchemaProductOrderStat = {
  __typename?: 'ProductOrderStat';
  productName: Scalars['String']['output'];
  data: Array<SchemaPoint>;
};

/** What a product is served in or, for what isn't a drink, what it is. */
export enum SchemaProductType {
  Boks = 'BOKS',
  Flaske = 'FLASKE',
  Glass = 'GLASS',
  Vinglass = 'VINGLASS',
  Shot = 'SHOT',
  Snacks = 'SNACKS',
  Snus = 'SNUS'
}

export type SchemaQuery = {
  __typename?: 'Query';
  transactionList: Array<SchemaTransaction>;
  inventoryTransactionList: Array<SchemaInventoryTransaction>;
  /** How many there are in all, to count the pages of `transactionList` with. */
  transactionCount: Scalars['Int']['output'];
  /** How many there are in all, to count the pages of `inventoryTransactionList` with. */
  inventoryTransactionCount: Scalars['Int']['output'];
  /** The last time a product was bought at a price, to compare a new purchase with. */
  lastPurchase?: Maybe<SchemaInventoryTransaction>;
  inventoryReport: SchemaInventoryReport;
  allProducts: Array<SchemaProduct>;
  allOrders: Array<SchemaOrder>;
  orderList: Array<SchemaOrder>;
  /** How many there are in all, to count the pages of `orderList` with. */
  orderCount: Scalars['Int']['output'];
  /** Every country a product can come from, by name. */
  countries: Array<SchemaCountry>;
  /** The highest balance a deposit may bring someone to. Set in the Django admin. */
  saldoMax: Scalars['Int']['output'];
  /** What one bong pays for: one product, up to this much. Set in the Django admin. */
  bongValue: Scalars['Int']['output'];
  /** The least that can be paid by Vipps, in kroner. Set in the Django admin. */
  vippsMinimum: Scalars['Int']['output'];
  /** Whether the menu has its title above it. Set in the Django admin. */
  menuTitle: Scalars['Boolean']['output'];
  /** Whether the menu shows the country's flag. Set in the Django admin. */
  menuFlags: Scalars['Boolean']['output'];
  /** Whether the menu shows what a product is served in. Set in the Django admin. */
  menuIcons: Scalars['Boolean']['output'];
  /** Whether the menu has a heading for each group of products. Set in the Django admin. */
  menuGrouped: Scalars['Boolean']['output'];
  /** The order of the products on the menu. Set in the Django admin. */
  menuSort: SchemaMenuSort;
  /** Whether the menu writes 50,- instead of 50. Set in the Django admin. */
  menuPriceDash: Scalars['Boolean']['output'];
  /** Between two days, both included. Without them, for all time. */
  orderStats: SchemaOrderStats;
  /** Between two days, both included. Without them, for all time. */
  productStats: Array<SchemaProductOrderStat>;
  allUsers: Array<SchemaUser>;
  user: SchemaUser;
  /** The person a scanned card belongs to, or null for an unknown card. */
  userByCard?: Maybe<SchemaUser>;
  /** Those offered in the kasse as someone a Vipps payment or deposit can go to. */
  vippsRecipients: Array<SchemaUser>;
  /** Every registered card. */
  allCards: Array<SchemaCard>;
};


export type SchemaQueryTransactionListArgs = {
  ordering?: Array<SchemaTransactionOrdering>;
  pagination?: InputMaybe<SchemaOffsetPaginationInput>;
};


export type SchemaQueryInventoryTransactionListArgs = {
  ordering?: Array<SchemaInventoryTransactionOrdering>;
  pagination?: InputMaybe<SchemaOffsetPaginationInput>;
};


export type SchemaQueryLastPurchaseArgs = {
  productId: Scalars['ID']['input'];
};


export type SchemaQueryInventoryReportArgs = {
  startTime: Scalars['DateTime']['input'];
  endTime: Scalars['DateTime']['input'];
};


export type SchemaQueryAllProductsArgs = {
  filters?: InputMaybe<SchemaProductFilter>;
};


export type SchemaQueryAllOrdersArgs = {
  pagination?: InputMaybe<SchemaOffsetPaginationInput>;
};


export type SchemaQueryOrderListArgs = {
  ordering?: Array<SchemaOrderOrdering>;
  pagination?: InputMaybe<SchemaOffsetPaginationInput>;
};


export type SchemaQueryOrderStatsArgs = {
  start?: InputMaybe<Scalars['Date']['input']>;
  end?: InputMaybe<Scalars['Date']['input']>;
};


export type SchemaQueryProductStatsArgs = {
  start?: InputMaybe<Scalars['Date']['input']>;
  end?: InputMaybe<Scalars['Date']['input']>;
};


export type SchemaQueryUserArgs = {
  userId: Scalars['ID']['input'];
};


export type SchemaQueryUserByCardArgs = {
  uid: Scalars['String']['input'];
};

export type SchemaRegisterCardResponse = SchemaRegisterCardSuccess | SchemaFormErrors;

export type SchemaRegisterCardSuccess = {
  __typename?: 'RegisterCardSuccess';
  card: SchemaCard;
};

export type SchemaSetProductBarcodeResponse = SchemaSetProductBarcodeSuccess | SchemaFormErrors;

export type SchemaSetProductBarcodeSuccess = {
  __typename?: 'SetProductBarcodeSuccess';
  product: SchemaProduct;
  previousProduct?: Maybe<SchemaProduct>;
};

export type SchemaTopMonth = {
  __typename?: 'TopMonth';
  period: Scalars['String']['output'];
  count: Scalars['Int']['output'];
  sum: Scalars['Float']['output'];
};

export type SchemaTransaction = {
  __typename?: 'Transaction';
  id: Scalars['ID']['output'];
  user: SchemaUser;
  amount: Scalars['Decimal']['output'];
  created: Scalars['DateTime']['output'];
  /** Whose Vipps the money went to, when it was paid by Vipps. */
  vippsRecipient?: Maybe<SchemaUser>;
  /** Null for deposits from before this was recorded. */
  paymentMethod?: Maybe<SchemaDepositMethod>;
};

export type SchemaTransactionOrdering =
  { created: SchemaOrdering; };

export type SchemaUpdateProductResponse = SchemaUpdateProductSuccess | SchemaProductNotFound | SchemaFormErrors;

export type SchemaUpdateProductSuccess = {
  __typename?: 'UpdateProductSuccess';
  product: SchemaProduct;
};

export type SchemaUser = {
  __typename?: 'User';
  id: Scalars['ID']['output'];
  firstName: Scalars['String']['output'];
  lastName: Scalars['String']['output'];
  profile?: Maybe<SchemaUserProfile>;
  /** Their name or, for a login without one, its username. Never an email address. */
  displayName: Scalars['String']['output'];
  /** Buys at internal prices, as admins and superusers do. Everyone else pays external prices. */
  internalPrices: Scalars['Boolean']['output'];
};

export type SchemaUserInput = {
  email?: InputMaybe<Scalars['String']['input']>;
  firstName?: InputMaybe<Scalars['String']['input']>;
  lastName?: InputMaybe<Scalars['String']['input']>;
};

export type SchemaUserProfile = {
  __typename?: 'UserProfile';
  id: Scalars['ID']['output'];
  balance: Scalars['Decimal']['output'];
  image: Scalars['String']['output'];
  /** Offered in the kasse as someone a Vipps payment or deposit can go to. */
  vippsRecipient: Scalars['Boolean']['output'];
  lastPurchaseDate: Scalars['DateTime']['output'];
  /** What they have bought for in all, between two days if given, both included. */
  orderSumTotal: Scalars['Decimal']['output'];
  topMonths: Array<SchemaTopMonth>;
  productOrderStats: Array<SchemaProductOrderStat>;
};


export type SchemaUserProfileOrderSumTotalArgs = {
  start?: InputMaybe<Scalars['Date']['input']>;
  end?: InputMaybe<Scalars['Date']['input']>;
};

/** What came in by Vipps to one person's Vipps in a period. */
export type SchemaVippsRecipientTotal = {
  __typename?: 'VippsRecipientTotal';
  name: Scalars['String']['output'];
  /** Paid for orders by Vipps. */
  orders: Scalars['Decimal']['output'];
  /** Deposits paid by Vipps. */
  deposits: Scalars['Decimal']['output'];
};

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** How a deposit was paid. */
export type DepositMethod =
  | 'KONTANT'
  | 'VIPPS';

export type InventoryTransactionInput = {
  productId: string | number;
  /** Units, not packs. */
  amount: number;
  unitPrice: string;
  comment?: string;
  /** How many units came in each pack, 1 if bought singly. */
  packSize?: number;
  /** The person registering it. The app has no login, so they choose themselves. */
  registeredById: string | number;
  /** The person who bought it, by default the one registering it. */
  boughtById?: string | number | null | undefined;
  /** The day it was bought, by default today. */
  boughtOn?: string | null | undefined;
};

export type MenuGroup =
  | 'OL'
  | 'CIDER'
  | 'VIN'
  | 'SPRIT'
  | 'ALKOHOLFRITT'
  | 'SNACKS'
  | 'SNUS';

/** The order of the products on the menu. */
export type MenuSort =
  | 'PRICE'
  | 'NAME';

export type OrderLineInput = {
  productId: string | number;
  amount: number;
  /** How many of the units are paid with a bong. */
  bonger?: number;
};

/** How an order was paid. Bonger can also pay part of an order of another kind. */
export type PaymentMethod =
  | 'SALDO'
  | 'KONTANT'
  | 'VIPPS'
  | 'BONG';

export type ProductInput = {
  name: string;
  salePriceInt: string;
  salePriceExt: string;
  productType?: ProductType | null | undefined;
  menuGroup?: MenuGroup | null | undefined;
  volumeLiter?: string | null | undefined;
  alcoholPercent?: string | null | undefined;
  /** ISO 3166-1 code, or empty if it isn't known. */
  country?: string;
  barcode?: string;
  /** A JPEG, PNG or WebP file, in base64. */
  image?: string;
  /** For what is poured, like shots. It is for sale at once, and never sells out. */
  alwaysInStock?: boolean;
};

/** What a product is served in or, for what isn't a drink, what it is. */
export type ProductType =
  | 'BOKS'
  | 'FLASKE'
  | 'GLASS'
  | 'VINGLASS'
  | 'SHOT'
  | 'SNACKS'
  | 'SNUS';

export type CreateUserMutationVariables = Exact<{
  firstName: string;
  lastName: string;
  email: string;
  cardUid?: string;
  cardLabel?: string;
}>;


export type CreateUserMutation = { __typename: 'Mutation', createUser: { __typename: 'User', id: string, firstName: string, lastName: string, internalPrices: boolean, profile: { __typename: 'UserProfile', id: string, balance: string, image: string, lastPurchaseDate: string } | null } };

export type BarcodesPageQueryVariables = Exact<{ [key: string]: never; }>;


export type BarcodesPageQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, volumeLiter: string | null, productType: ProductType | null, barcode: string, active: boolean }> };

export type SetProductBarcodeMutationVariables = Exact<{
  productId: string | number;
  barcode: string;
  replace: boolean;
}>;


export type SetProductBarcodeMutation = { __typename: 'Mutation', setProductBarcode:
    | { __typename: 'SetProductBarcodeSuccess', product: { __typename: 'Product', id: string, name: string, barcode: string }, previousProduct: { __typename: 'Product', id: string, name: string, barcode: string } | null }
    | { __typename: 'FormErrors', message: string }
   };

export type CardsPageQueryVariables = Exact<{ [key: string]: never; }>;


export type CardsPageQuery = { __typename: 'Query', allCards: Array<{ __typename: 'Card', id: string, uid: string, label: string, created: string, user: { __typename: 'User', id: string, firstName: string, lastName: string } }> };

export type DeleteCardMutationVariables = Exact<{
  cardId: string | number;
}>;


export type DeleteCardMutation = { __typename: 'Mutation', deleteCard:
    | { __typename: 'DeleteCardSuccess', id: string }
    | { __typename: 'FormErrors', message: string }
   };

export type RegisterCardMutationVariables = Exact<{
  uid: string;
  userId: string | number;
  label: string;
}>;


export type RegisterCardMutation = { __typename: 'Mutation', registerCard:
    | { __typename: 'RegisterCardSuccess', card: { __typename: 'Card', id: string, uid: string, label: string, created: string, user: { __typename: 'User', id: string, firstName: string, lastName: string } } }
    | { __typename: 'FormErrors', message: string }
   };

export type UserByCardQueryVariables = Exact<{
  uid: string;
}>;


export type UserByCardQuery = { __typename: 'Query', userByCard: { __typename: 'User', id: string, firstName: string, lastName: string, internalPrices: boolean, profile: { __typename: 'UserProfile', id: string, balance: string, image: string, lastPurchaseDate: string } | null } | null };

export type CreateDepositMutationVariables = Exact<{
  userId: string | number;
  amount: number;
  requestId?: string | null | undefined;
  paymentMethod?: DepositMethod | null | undefined;
  vippsRecipientId?: string | number | null | undefined;
}>;


export type CreateDepositMutation = { __typename: 'Mutation', createDeposit:
    | { __typename: 'CreateDepositSuccess', transaction: { __typename: 'Transaction', id: string, amount: string, user: { __typename: 'User', id: string, firstName: string, lastName: string, profile: { __typename: 'UserProfile', id: string, balance: string } | null } } }
    | { __typename: 'AboveMaxSaldo', error: boolean, message: string, maxSaldo: number, above: number }
    | { __typename: 'AlreadyRegistered', error: boolean, message: string }
    | { __typename: 'FormErrors', error: boolean, message: string, fields: Array<{ __typename: 'FieldError', field: string, message: string }> }
   };

export type VippsRecipientsQueryVariables = Exact<{ [key: string]: never; }>;


export type VippsRecipientsQuery = { __typename: 'Query', vippsMinimum: number, vippsRecipients: Array<{ __typename: 'User', id: string, firstName: string, lastName: string }> };

export type CreateInventoryTransactionMutationVariables = Exact<{
  data: InventoryTransactionInput;
}>;


export type CreateInventoryTransactionMutation = { __typename: 'Mutation', createInventoryTransaction:
    | { __typename: 'CreateInventoryTransactionSuccess', inventoryTransaction: { __typename: 'InventoryTransaction', id: string, product: { __typename: 'Product', id: string, name: string, active: boolean, inventoryAmount: number } } }
    | { __typename: 'FormErrors', message: string, fields: Array<{ __typename: 'FieldError', field: string, message: string }> }
   };

export type CreateProductMutationVariables = Exact<{
  data: ProductInput;
}>;


export type CreateProductMutation = { __typename: 'Mutation', createProduct:
    | { __typename: 'CreateProductSuccess', product: { __typename: 'Product', id: string, name: string } }
    | { __typename: 'FormErrors', message: string }
   };

export type EditProductPageQueryVariables = Exact<{ [key: string]: never; }>;


export type EditProductPageQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, barcode: string, salePriceInt: string, salePriceExt: string, productType: ProductType | null, menuGroup: MenuGroup | null, volumeLiter: string | null, alcoholPercent: string | null, imageUrl: string, active: boolean, alwaysInStock: boolean, inventoryAmount: number, country: { __typename: 'Country', code: string } | null }>, countries: Array<{ __typename: 'Country', code: string, name: string, flag: string }> };

export type InventoryPageQueryVariables = Exact<{
  limit?: number | null | undefined;
  offset?: number | null | undefined;
}>;


export type InventoryPageQuery = { __typename: 'Query', inventoryTransactionCount: number, allProducts: Array<{ __typename: 'Product', id: string, name: string, active: boolean, inventoryAmount: number, alwaysInStock: boolean, updated: string, wholesaleUnitPrice: string, wholesaleValue: string, country: { __typename: 'Country', name: string, flag: string } | null }>, inventoryTransactionList: Array<{ __typename: 'InventoryTransaction', id: string, created: string, boughtOn: string, amount: number, unitPrice: string, packSize: number, comment: string, product: { __typename: 'Product', name: string }, user: { __typename: 'User', id: string, displayName: string }, boughtBy: { __typename: 'User', id: string, displayName: string } }> };

export type InventoryProductsQueryVariables = Exact<{ [key: string]: never; }>;


export type InventoryProductsQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, volumeLiter: string | null, productType: ProductType | null, active: boolean, inventoryAmount: number, alwaysInStock: boolean, barcode: string }>, allUsers: Array<{ __typename: 'User', id: string, firstName: string, lastName: string }> };

export type InventoryReportQueryVariables = Exact<{
  startTime: string;
  endTime: string;
}>;


export type InventoryReportQuery = { __typename: 'Query', inventoryReport: { __typename: 'InventoryReport', inventoryPurchases: string, productSales: string, deposits: string, orderPurchases: string, balancePurchases: string, cashSales: string, vippsSales: string, bonger: number, bongSum: string, balanceAtStart: string, balanceAtEnd: string, products: Array<{ __typename: 'InventoryReportProduct', productId: string, productName: string, purchaseUnits: number, purchaseValue: string, salesUnits: number, salesValue: string }>, vippsByRecipient: Array<{ __typename: 'VippsRecipientTotal', name: string, orders: string, deposits: string }> } };

export type LastPurchaseQueryVariables = Exact<{
  productId: string | number;
}>;


export type LastPurchaseQuery = { __typename: 'Query', lastPurchase: { __typename: 'InventoryTransaction', id: string, boughtOn: string, amount: number, unitPrice: string, packSize: number } | null };

export type NewProductPageQueryVariables = Exact<{ [key: string]: never; }>;


export type NewProductPageQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, barcode: string, country: { __typename: 'Country', code: string } | null }>, countries: Array<{ __typename: 'Country', code: string, name: string, flag: string }> };

export type UpdateProductMutationVariables = Exact<{
  id: string | number;
  data: ProductInput;
  active: boolean;
  removeImage: boolean;
}>;


export type UpdateProductMutation = { __typename: 'Mutation', updateProduct:
    | { __typename: 'UpdateProductSuccess', product: { __typename: 'Product', id: string, name: string } }
    | { __typename: 'ProductNotFound', message: string }
    | { __typename: 'FormErrors', message: string }
   };

export type KasseSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type KasseSettingsQuery = { __typename: 'Query', saldoMax: number, bongValue: number, vippsMinimum: number, vippsRecipients: Array<{ __typename: 'User', id: string, firstName: string, lastName: string }> };

export type OrderListQueryVariables = Exact<{
  limit?: number | null | undefined;
  offset?: number | null | undefined;
}>;


export type OrderListQuery = { __typename: 'Query', orderCount: number, orderList: Array<{ __typename: 'Order', id: string, isExternal: boolean, created: string, orderSum: string, bongSum: string, paymentMethod: PaymentMethod, vippsRecipient: { __typename: 'User', id: string, displayName: string } | null, customer: { __typename: 'User', id: string, displayName: string, profile: { __typename: 'UserProfile', id: string, balance: string } | null } | null, orderlines: Array<{ __typename: 'OrderLine', id: string, amount: number, unitPrice: string, bonger: number, product: { __typename: 'Product', id: string, name: string, salePriceExt: string, salePriceInt: string } }> }> };

export type PurchaseListQueryVariables = Exact<{
  limit?: number | null | undefined;
  offset?: number | null | undefined;
}>;


export type PurchaseListQuery = { __typename: 'Query', inventoryTransactionCount: number, inventoryTransactionList: Array<{ __typename: 'InventoryTransaction', id: string, created: string, boughtOn: string, amount: number, unitPrice: string, comment: string, product: { __typename: 'Product', id: string, name: string }, user: { __typename: 'User', id: string, displayName: string }, boughtBy: { __typename: 'User', id: string, displayName: string } }> };

export type TransactionListQueryVariables = Exact<{
  limit?: number | null | undefined;
  offset?: number | null | undefined;
}>;


export type TransactionListQuery = { __typename: 'Query', transactionCount: number, transactionList: Array<{ __typename: 'Transaction', id: string, created: string, amount: string, paymentMethod: DepositMethod | null, vippsRecipient: { __typename: 'User', id: string, displayName: string } | null, user: { __typename: 'User', id: string, displayName: string, profile: { __typename: 'UserProfile', id: string, balance: string } | null } }> };

export type MenuQueryVariables = Exact<{ [key: string]: never; }>;


export type MenuQuery = { __typename: 'Query', menuTitle: boolean, menuFlags: boolean, menuIcons: boolean, menuGrouped: boolean, menuSort: MenuSort, menuPriceDash: boolean, allProducts: Array<{ __typename: 'Product', id: string, name: string, productType: ProductType | null, menuGroup: MenuGroup | null, volumeLiter: string | null, alcoholPercent: string | null, salePriceExt: string, country: { __typename: 'Country', code: string, name: string, flag: string } | null }> };

export type AllProductsQueryVariables = Exact<{ [key: string]: never; }>;


export type AllProductsQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, imageUrl: string, barcode: string, salePriceExt: string, salePriceInt: string, active: boolean, inventoryAmount: number, alwaysInStock: boolean, country: { __typename: 'Country', code: string, name: string, flag: string } | null }> };

export type AllUsersQueryVariables = Exact<{ [key: string]: never; }>;


export type AllUsersQuery = { __typename: 'Query', allUsers: Array<{ __typename: 'User', id: string, firstName: string, lastName: string, internalPrices: boolean, profile: { __typename: 'UserProfile', id: string, balance: string, image: string, lastPurchaseDate: string } | null }> };

export type CreateOrderMutationVariables = Exact<{
  customerId: string | number;
  orderLines: Array<OrderLineInput> | OrderLineInput;
  isExternal: boolean;
  paymentMethod?: PaymentMethod | null | undefined;
  requestId?: string | null | undefined;
  expectedSum?: string | null | undefined;
  vippsRecipientId?: string | number | null | undefined;
}>;


export type CreateOrderMutation = { __typename: 'Mutation', createOrder:
    | { __typename: 'CreateOrderSuccess', order: { __typename: 'Order', id: string, isExternal: boolean, orderSum: string, bongSum: string, paymentMethod: PaymentMethod, customer: { __typename: 'User', id: string, firstName: string, lastName: string, profile: { __typename: 'UserProfile', id: string, balance: string } | null } | null, orderlines: Array<{ __typename: 'OrderLine', id: string, amount: number, unitPrice: string, bonger: number, product: { __typename: 'Product', id: string, name: string, salePriceExt: string, salePriceInt: string, active: boolean, inventoryAmount: number } }> } }
    | { __typename: 'InsufficientFunds', error: boolean, message: string, amountLacking: number }
    | { __typename: 'AlreadyRegistered', error: boolean, message: string }
    | { __typename: 'FormErrors', error: boolean, message: string, fields: Array<{ __typename: 'FieldError', field: string, message: string }> }
   };

export type AllProductStatsQueryVariables = Exact<{
  active?: boolean | null | undefined;
  start?: string | null | undefined;
  end?: string | null | undefined;
}>;


export type AllProductStatsQuery = { __typename: 'Query', allProducts: Array<{ __typename: 'Product', id: string, name: string, userCounts: Array<{ name: string; count: number }> }> };

export type OrderStatsQueryVariables = Exact<{
  start?: string | null | undefined;
  end?: string | null | undefined;
}>;


export type OrderStatsQuery = { __typename: 'Query', orderStats: { __typename: 'OrderStats', yearly: Array<{ __typename: 'OrderStatsByTime', period: number, count: string }>, monthly: Array<{ __typename: 'OrderStatsByTime', period: number, count: string }>, daily: Array<{ __typename: 'OrderStatsByTime', period: number, count: string }>, hourly: Array<{ __typename: 'OrderStatsByTime', period: number, count: string }> } };

export type ProductStatsQueryVariables = Exact<{
  start?: string | null | undefined;
  end?: string | null | undefined;
}>;


export type ProductStatsQuery = { __typename: 'Query', productStats: Array<{ __typename: 'ProductOrderStat', productName: string, data: Array<{ __typename: 'Point', x: string, y: number }> }> };

export type UserStatsQueryVariables = Exact<{
  start?: string | null | undefined;
  end?: string | null | undefined;
}>;


export type UserStatsQuery = { __typename: 'Query', allUsers: Array<{ __typename: 'User', id: string, firstName: string, lastName: string, profile: { __typename: 'UserProfile', id: string, orderSumTotal: string } | null }> };

export type UserDetailQueryVariables = Exact<{
  userId: string | number;
}>;


export type UserDetailQuery = { __typename: 'Query', user: { __typename: 'User', id: string, firstName: string, lastName: string, profile: { __typename: 'UserProfile', id: string, balance: string, image: string, lastPurchaseDate: string, orderSumTotal: string, topMonths: Array<{ __typename: 'TopMonth', period: string, sum: number, count: number }>, productOrderStats: Array<{ __typename: 'ProductOrderStat', productName: string, data: Array<{ __typename: 'Point', x: string, y: number }> }> } | null } };


export const CreateUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"firstName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"lastName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"email"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cardUid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},"defaultValue":{"kind":"StringValue","value":"","block":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cardLabel"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},"defaultValue":{"kind":"StringValue","value":"","block":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"firstName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"firstName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"lastName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"lastName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"email"},"value":{"kind":"Variable","name":{"kind":"Name","value":"email"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"cardUid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cardUid"}}},{"kind":"Argument","name":{"kind":"Name","value":"cardLabel"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cardLabel"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"internalPrices"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"lastPurchaseDate"}}]}}]}}]}}]} as unknown as DocumentNode<CreateUserMutation, CreateUserMutationVariables>;
export const BarcodesPageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"barcodesPage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"volumeLiter"}},{"kind":"Field","name":{"kind":"Name","value":"productType"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}},{"kind":"Field","name":{"kind":"Name","value":"active"}}]}}]}}]} as unknown as DocumentNode<BarcodesPageQuery, BarcodesPageQueryVariables>;
export const SetProductBarcodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"setProductBarcode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"productId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"barcode"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"replace"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setProductBarcode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"productId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"productId"}}},{"kind":"Argument","name":{"kind":"Name","value":"barcode"},"value":{"kind":"Variable","name":{"kind":"Name","value":"barcode"}}},{"kind":"Argument","name":{"kind":"Name","value":"replace"},"value":{"kind":"Variable","name":{"kind":"Name","value":"replace"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SetProductBarcodeSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousProduct"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]} as unknown as DocumentNode<SetProductBarcodeMutation, SetProductBarcodeMutationVariables>;
export const CardsPageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"cardsPage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allCards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"uid"}},{"kind":"Field","name":{"kind":"Name","value":"label"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]}}]} as unknown as DocumentNode<CardsPageQuery, CardsPageQueryVariables>;
export const DeleteCardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"deleteCard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cardId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteCard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"cardId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cardId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteCardSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]} as unknown as DocumentNode<DeleteCardMutation, DeleteCardMutationVariables>;
export const RegisterCardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"registerCard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"label"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"registerCard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uid"}}},{"kind":"Argument","name":{"kind":"Name","value":"userId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"Argument","name":{"kind":"Name","value":"label"},"value":{"kind":"Variable","name":{"kind":"Name","value":"label"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"RegisterCardSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"card"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"uid"}},{"kind":"Field","name":{"kind":"Name","value":"label"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]} as unknown as DocumentNode<RegisterCardMutation, RegisterCardMutationVariables>;
export const UserByCardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"userByCard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userByCard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"internalPrices"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"lastPurchaseDate"}}]}}]}}]}}]} as unknown as DocumentNode<UserByCardQuery, UserByCardQueryVariables>;
export const CreateDepositDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDeposit"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"amount"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"requestId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"paymentMethod"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DepositMethod"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"vippsRecipientId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDeposit"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"Argument","name":{"kind":"Name","value":"amount"},"value":{"kind":"Variable","name":{"kind":"Name","value":"amount"}}},{"kind":"Argument","name":{"kind":"Name","value":"requestId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"requestId"}}},{"kind":"Argument","name":{"kind":"Name","value":"paymentMethod"},"value":{"kind":"Variable","name":{"kind":"Name","value":"paymentMethod"}}},{"kind":"Argument","name":{"kind":"Name","value":"vippsRecipientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"vippsRecipientId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDepositSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"transaction"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AboveMaxSaldo"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"maxSaldo"}},{"kind":"Field","name":{"kind":"Name","value":"above"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AlreadyRegistered"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"fields"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"field"}},{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]}}]} as unknown as DocumentNode<CreateDepositMutation, CreateDepositMutationVariables>;
export const VippsRecipientsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"vippsRecipients"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"vippsMinimum"}},{"kind":"Field","name":{"kind":"Name","value":"vippsRecipients"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]} as unknown as DocumentNode<VippsRecipientsQuery, VippsRecipientsQueryVariables>;
export const CreateInventoryTransactionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"createInventoryTransaction"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"InventoryTransactionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createInventoryTransaction"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CreateInventoryTransactionSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inventoryTransaction"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"fields"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"field"}},{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]}}]} as unknown as DocumentNode<CreateInventoryTransactionMutation, CreateInventoryTransactionMutationVariables>;
export const CreateProductDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"createProduct"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ProductInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createProduct"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CreateProductSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]} as unknown as DocumentNode<CreateProductMutation, CreateProductMutationVariables>;
export const EditProductPageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"editProductPage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceInt"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceExt"}},{"kind":"Field","name":{"kind":"Name","value":"productType"}},{"kind":"Field","name":{"kind":"Name","value":"menuGroup"}},{"kind":"Field","name":{"kind":"Name","value":"volumeLiter"}},{"kind":"Field","name":{"kind":"Name","value":"alcoholPercent"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"alwaysInStock"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}},{"kind":"Field","name":{"kind":"Name","value":"country"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"flag"}}]}}]}}]} as unknown as DocumentNode<EditProductPageQuery, EditProductPageQueryVariables>;
export const InventoryPageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"inventoryPage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"20"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"country"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"flag"}}]}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}},{"kind":"Field","name":{"kind":"Name","value":"alwaysInStock"}},{"kind":"Field","name":{"kind":"Name","value":"updated"}},{"kind":"Field","name":{"kind":"Name","value":"wholesaleUnitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"wholesaleValue"}}]}},{"kind":"Field","name":{"kind":"Name","value":"inventoryTransactionCount"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryTransactionList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ordering"},"value":{"kind":"ListValue","values":[{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"created"},"value":{"kind":"EnumValue","value":"DESC"}}]}]}},{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"boughtOn"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"unitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"packSize"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"boughtBy"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}}]}}]}}]} as unknown as DocumentNode<InventoryPageQuery, InventoryPageQueryVariables>;
export const InventoryProductsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"inventoryProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"volumeLiter"}},{"kind":"Field","name":{"kind":"Name","value":"productType"}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}},{"kind":"Field","name":{"kind":"Name","value":"alwaysInStock"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}}]}},{"kind":"Field","name":{"kind":"Name","value":"allUsers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]} as unknown as DocumentNode<InventoryProductsQuery, InventoryProductsQueryVariables>;
export const InventoryReportDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"inventoryReport"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startTime"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DateTime"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endTime"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DateTime"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inventoryReport"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"startTime"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startTime"}}},{"kind":"Argument","name":{"kind":"Name","value":"endTime"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endTime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"products"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productId"}},{"kind":"Field","name":{"kind":"Name","value":"productName"}},{"kind":"Field","name":{"kind":"Name","value":"purchaseUnits"}},{"kind":"Field","name":{"kind":"Name","value":"purchaseValue"}},{"kind":"Field","name":{"kind":"Name","value":"salesUnits"}},{"kind":"Field","name":{"kind":"Name","value":"salesValue"}}]}},{"kind":"Field","name":{"kind":"Name","value":"inventoryPurchases"}},{"kind":"Field","name":{"kind":"Name","value":"productSales"}},{"kind":"Field","name":{"kind":"Name","value":"deposits"}},{"kind":"Field","name":{"kind":"Name","value":"orderPurchases"}},{"kind":"Field","name":{"kind":"Name","value":"balancePurchases"}},{"kind":"Field","name":{"kind":"Name","value":"cashSales"}},{"kind":"Field","name":{"kind":"Name","value":"vippsSales"}},{"kind":"Field","name":{"kind":"Name","value":"vippsByRecipient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orders"}},{"kind":"Field","name":{"kind":"Name","value":"deposits"}}]}},{"kind":"Field","name":{"kind":"Name","value":"bonger"}},{"kind":"Field","name":{"kind":"Name","value":"bongSum"}},{"kind":"Field","name":{"kind":"Name","value":"balanceAtStart"}},{"kind":"Field","name":{"kind":"Name","value":"balanceAtEnd"}}]}}]}}]} as unknown as DocumentNode<InventoryReportQuery, InventoryReportQueryVariables>;
export const LastPurchaseDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"lastPurchase"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"productId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"lastPurchase"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"productId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"productId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"boughtOn"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"unitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"packSize"}}]}}]}}]} as unknown as DocumentNode<LastPurchaseQuery, LastPurchaseQueryVariables>;
export const NewProductPageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"newProductPage"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}},{"kind":"Field","name":{"kind":"Name","value":"country"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"countries"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"flag"}}]}}]}}]} as unknown as DocumentNode<NewProductPageQuery, NewProductPageQueryVariables>;
export const UpdateProductDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"updateProduct"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ProductInput"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"active"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"removeImage"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateProduct"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"Argument","name":{"kind":"Name","value":"active"},"value":{"kind":"Variable","name":{"kind":"Name","value":"active"}}},{"kind":"Argument","name":{"kind":"Name","value":"removeImage"},"value":{"kind":"Variable","name":{"kind":"Name","value":"removeImage"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateProductSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ProductNotFound"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]} as unknown as DocumentNode<UpdateProductMutation, UpdateProductMutationVariables>;
export const KasseSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"kasseSettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"saldoMax"}},{"kind":"Field","name":{"kind":"Name","value":"bongValue"}},{"kind":"Field","name":{"kind":"Name","value":"vippsMinimum"}},{"kind":"Field","name":{"kind":"Name","value":"vippsRecipients"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}}]}}]}}]} as unknown as DocumentNode<KasseSettingsQuery, KasseSettingsQueryVariables>;
export const OrderListDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"orderList"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"10"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"orderCount"}},{"kind":"Field","name":{"kind":"Name","value":"orderList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ordering"},"value":{"kind":"ListValue","values":[{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"created"},"value":{"kind":"EnumValue","value":"DESC"}}]}]}},{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"isExternal"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"orderSum"}},{"kind":"Field","name":{"kind":"Name","value":"bongSum"}},{"kind":"Field","name":{"kind":"Name","value":"paymentMethod"}},{"kind":"Field","name":{"kind":"Name","value":"vippsRecipient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"customer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"orderlines"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"unitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"bonger"}},{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceExt"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceInt"}}]}}]}}]}}]}}]} as unknown as DocumentNode<OrderListQuery, OrderListQueryVariables>;
export const PurchaseListDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"purchaseList"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"10"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inventoryTransactionCount"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryTransactionList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ordering"},"value":{"kind":"ListValue","values":[{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"created"},"value":{"kind":"EnumValue","value":"DESC"}}]}]}},{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"boughtOn"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"unitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"boughtBy"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}}]}}]}}]} as unknown as DocumentNode<PurchaseListQuery, PurchaseListQueryVariables>;
export const TransactionListDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"transactionList"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"10"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"0"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"transactionCount"}},{"kind":"Field","name":{"kind":"Name","value":"transactionList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ordering"},"value":{"kind":"ListValue","values":[{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"created"},"value":{"kind":"EnumValue","value":"DESC"}}]}]}},{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"offset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"paymentMethod"}},{"kind":"Field","name":{"kind":"Name","value":"vippsRecipient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}}]}}]}}]} as unknown as DocumentNode<TransactionListQuery, TransactionListQueryVariables>;
export const MenuDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"menu"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"menuTitle"}},{"kind":"Field","name":{"kind":"Name","value":"menuFlags"}},{"kind":"Field","name":{"kind":"Name","value":"menuIcons"}},{"kind":"Field","name":{"kind":"Name","value":"menuGrouped"}},{"kind":"Field","name":{"kind":"Name","value":"menuSort"}},{"kind":"Field","name":{"kind":"Name","value":"menuPriceDash"}},{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"filters"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"active"},"value":{"kind":"BooleanValue","value":true}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"productType"}},{"kind":"Field","name":{"kind":"Name","value":"menuGroup"}},{"kind":"Field","name":{"kind":"Name","value":"volumeLiter"}},{"kind":"Field","name":{"kind":"Name","value":"alcoholPercent"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceExt"}},{"kind":"Field","name":{"kind":"Name","value":"country"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"flag"}}]}}]}}]}}]} as unknown as DocumentNode<MenuQuery, MenuQueryVariables>;
export const AllProductsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"country"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"code"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"flag"}}]}},{"kind":"Field","name":{"kind":"Name","value":"barcode"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceExt"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceInt"}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}},{"kind":"Field","name":{"kind":"Name","value":"alwaysInStock"}}]}}]}}]} as unknown as DocumentNode<AllProductsQuery, AllProductsQueryVariables>;
export const AllUsersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"allUsers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allUsers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"internalPrices"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"lastPurchaseDate"}}]}}]}}]}}]} as unknown as DocumentNode<AllUsersQuery, AllUsersQueryVariables>;
export const CreateOrderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateOrder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"customerId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderLines"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"OrderLineInput"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"isExternal"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"paymentMethod"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"PaymentMethod"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"requestId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expectedSum"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Decimal"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"vippsRecipientId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createOrder"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"customerId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"customerId"}}},{"kind":"Argument","name":{"kind":"Name","value":"orderLines"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderLines"}}},{"kind":"Argument","name":{"kind":"Name","value":"isExternal"},"value":{"kind":"Variable","name":{"kind":"Name","value":"isExternal"}}},{"kind":"Argument","name":{"kind":"Name","value":"paymentMethod"},"value":{"kind":"Variable","name":{"kind":"Name","value":"paymentMethod"}}},{"kind":"Argument","name":{"kind":"Name","value":"requestId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"requestId"}}},{"kind":"Argument","name":{"kind":"Name","value":"expectedSum"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expectedSum"}}},{"kind":"Argument","name":{"kind":"Name","value":"vippsRecipientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"vippsRecipientId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CreateOrderSuccess"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"order"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"isExternal"}},{"kind":"Field","name":{"kind":"Name","value":"customer"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"orderlines"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"amount"}},{"kind":"Field","name":{"kind":"Name","value":"unitPrice"}},{"kind":"Field","name":{"kind":"Name","value":"bonger"}},{"kind":"Field","name":{"kind":"Name","value":"product"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceExt"}},{"kind":"Field","name":{"kind":"Name","value":"salePriceInt"}},{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"inventoryAmount"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"orderSum"}},{"kind":"Field","name":{"kind":"Name","value":"bongSum"}},{"kind":"Field","name":{"kind":"Name","value":"paymentMethod"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"InsufficientFunds"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"amountLacking"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AlreadyRegistered"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"FormErrors"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"error"}},{"kind":"Field","name":{"kind":"Name","value":"message"}},{"kind":"Field","name":{"kind":"Name","value":"fields"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"field"}},{"kind":"Field","name":{"kind":"Name","value":"message"}}]}}]}}]}}]}}]} as unknown as DocumentNode<CreateOrderMutation, CreateOrderMutationVariables>;
export const AllProductStatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"allProductStats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"active"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"start"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"end"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allProducts"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"filters"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"active"},"value":{"kind":"Variable","name":{"kind":"Name","value":"active"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"userCounts"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"start"},"value":{"kind":"Variable","name":{"kind":"Name","value":"start"}}},{"kind":"Argument","name":{"kind":"Name","value":"end"},"value":{"kind":"Variable","name":{"kind":"Name","value":"end"}}}]}]}}]}}]} as unknown as DocumentNode<AllProductStatsQuery, AllProductStatsQueryVariables>;
export const OrderStatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"orderStats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"start"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"end"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"orderStats"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"start"},"value":{"kind":"Variable","name":{"kind":"Name","value":"start"}}},{"kind":"Argument","name":{"kind":"Name","value":"end"},"value":{"kind":"Variable","name":{"kind":"Name","value":"end"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"yearly"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"period"}},{"kind":"Field","name":{"kind":"Name","value":"count"}}]}},{"kind":"Field","name":{"kind":"Name","value":"monthly"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"period"}},{"kind":"Field","name":{"kind":"Name","value":"count"}}]}},{"kind":"Field","name":{"kind":"Name","value":"daily"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"period"}},{"kind":"Field","name":{"kind":"Name","value":"count"}}]}},{"kind":"Field","name":{"kind":"Name","value":"hourly"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"period"}},{"kind":"Field","name":{"kind":"Name","value":"count"}}]}}]}}]}}]} as unknown as DocumentNode<OrderStatsQuery, OrderStatsQueryVariables>;
export const ProductStatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"productStats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"start"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"end"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productStats"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"start"},"value":{"kind":"Variable","name":{"kind":"Name","value":"start"}}},{"kind":"Argument","name":{"kind":"Name","value":"end"},"value":{"kind":"Variable","name":{"kind":"Name","value":"end"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productName"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"x"}},{"kind":"Field","name":{"kind":"Name","value":"y"}}]}}]}}]}}]} as unknown as DocumentNode<ProductStatsQuery, ProductStatsQueryVariables>;
export const UserStatsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"userStats"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"start"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"end"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Date"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"allUsers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"orderSumTotal"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"start"},"value":{"kind":"Variable","name":{"kind":"Name","value":"start"}}},{"kind":"Argument","name":{"kind":"Name","value":"end"},"value":{"kind":"Variable","name":{"kind":"Name","value":"end"}}}]}]}}]}}]}}]} as unknown as DocumentNode<UserStatsQuery, UserStatsQueryVariables>;
export const UserDetailDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"userDetail"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"profile"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"balance"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"lastPurchaseDate"}},{"kind":"Field","name":{"kind":"Name","value":"topMonths"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"period"}},{"kind":"Field","name":{"kind":"Name","value":"sum"}},{"kind":"Field","name":{"kind":"Name","value":"count"}}]}},{"kind":"Field","name":{"kind":"Name","value":"productOrderStats"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"productName"}},{"kind":"Field","name":{"kind":"Name","value":"data"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"x"}},{"kind":"Field","name":{"kind":"Name","value":"y"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"orderSumTotal"}}]}}]}}]}}]} as unknown as DocumentNode<UserDetailQuery, UserDetailQueryVariables>;