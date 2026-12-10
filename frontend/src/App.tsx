import { ApolloProvider } from "@apollo/client/react";
import React from "react";
import { BrowserRouter as Router } from "react-router-dom";

import { Routes } from "./Routes";
import client from "./client";
import { ToastProvider } from "./components/ToastProvider";

const App = (): React.JSX.Element => (
  <ApolloProvider client={client}>
    <Router>
      <ToastProvider>
        <Routes />
      </ToastProvider>
    </Router>
  </ApolloProvider>
);

export default App;
