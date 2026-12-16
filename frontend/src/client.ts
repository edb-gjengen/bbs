import { ApolloClient, HttpLink, InMemoryCache } from "@apollo/client";

const client = new ApolloClient({
  link: new HttpLink({ uri: import.meta.env.DEV ? "/graphql/" : `${import.meta.env.VITE_API_URL}/graphql/` }),
  cache: new InMemoryCache(),
  defaultOptions: {
    // Pages show what is known at once, and then what is new: others buy and register things at the same time
    watchQuery: { fetchPolicy: "cache-and-network" },
  },
});

export default client;
