import React from "react";
import { Outlet, Route, Routes as ReactRouterRoutes, useLocation } from "react-router-dom";

import { ErrorBoundary } from "./components/ErrorBoundary";
import { MainLayout } from "./components/MainLayout";
import { ScannerProvider } from "./scanner/ScannerProvider";
import { loadPage } from "./utils/loadPage";

const Barcodes = React.lazy(() => loadPage(() => import("./features/barcodes/Barcodes")));
const CustomerDisplay = React.lazy(() => loadPage(() => import("./features/kiosk/CustomerDisplay")));
const Kasse = React.lazy(() => loadPage(() => import("./features/kiosk/Kasse")));
const KasseSimulator = React.lazy(() => loadPage(() => import("./features/kiosk/KasseSimulator")));
const Cards = React.lazy(() => loadPage(() => import("./features/cards/Cards")));
const ScannerSettings = React.lazy(() => loadPage(() => import("./features/scanners/ScannerSettings")));
const Splash = React.lazy(() => loadPage(() => import("./components/Splash")));
const UserCreate = React.lazy(() => loadPage(() => import("./features/auth/UserCreate")));
const Deposit = React.lazy(() => loadPage(() => import("./features/deposit/Deposit")));
const Inventory = React.lazy(() => loadPage(() => import("./features/inventory/Inventory")));
const InventoryAdd = React.lazy(() => loadPage(() => import("./features/inventory/InventoryAdd")));
const ProductAdd = React.lazy(() => loadPage(() => import("./features/inventory/ProductAdd")));
const ProductEdit = React.lazy(() => loadPage(() => import("./features/inventory/ProductEdit")));
const InventoryReport = React.lazy(() => loadPage(() => import("./features/inventory/InventoryReport")));
const Log = React.lazy(() => loadPage(() => import("./features/log/Log")));
const Register = React.lazy(() => loadPage(() => import("./features/register/Register")));
const Menu = React.lazy(() => loadPage(() => import("./features/menu/MenuScreen")));
const OrderStats = React.lazy(() => loadPage(() => import("./features/stats/OrderStats")));
const ProductStats = React.lazy(() => loadPage(() => import("./features/stats/ProductStats")));
const Stats = React.lazy(() => loadPage(() => import("./features/stats/Stats")));
const UserStats = React.lazy(() => loadPage(() => import("./features/stats/UserStats")));
const UserDetail = React.lazy(() => loadPage(() => import("./features/users/UserDetail")));
const UserList = React.lazy(() => loadPage(() => import("./features/users/UserList")));

/** Pages that read the scanners. The customer display stays outside, so it never opens a reader the kasse uses. */
const WithScanners = () => (
  <ScannerProvider>
    <Outlet />
  </ScannerProvider>
);

export const Routes = (): React.JSX.Element => (
  <ErrorBoundary path={useLocation().pathname}>
    <React.Suspense fallback={<div>Laster …</div>}>
      <ReactRouterRoutes>
        <Route path="/customer-display" element={<CustomerDisplay />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/pos/simulator" element={<KasseSimulator />} />
        <Route element={<WithScanners />}>
          <Route path="/pos" element={<Kasse />} />
          <Route element={<MainLayout />}>
            <Route path="/barcodes" element={<Barcodes />} />
            <Route path="/cards" element={<Cards />} />
            <Route path="/scanners" element={<ScannerSettings />} />
            <Route path="/deposit" element={<Deposit />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/inventory/add" element={<InventoryAdd />} />
            <Route path="/inventory/new" element={<ProductAdd />} />
            <Route path="/inventory/:id/edit" element={<ProductEdit />} />
            <Route path="/report" element={<InventoryReport />} />
            <Route path="/log" element={<Log />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/stats/orders" element={<OrderStats />} />
            <Route path="/stats/products" element={<ProductStats />} />
            <Route path="/stats/users" element={<UserStats />} />
            <Route path="/users" element={<UserList />} />
            <Route path="/users/create" element={<UserCreate />} />
            <Route path="/user/:userId" element={<UserDetail />} />
            <Route path="/" element={<Register />} />
            <Route path="*" element={<Splash brandText="404" noOverlay />} />
          </Route>
        </Route>
      </ReactRouterRoutes>
    </React.Suspense>
  </ErrorBoundary>
);
