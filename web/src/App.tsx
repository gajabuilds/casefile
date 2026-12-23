import { AdminApp } from "@/AdminApp";
import { CustomerApp } from "@/CustomerApp";
import { isCustomerAddress } from "@/lib/customerAddress";

/** One web app for two people: the name it is opened at says whether to show the customer's. */
export function App() {
  const isCustomer = isCustomerAddress(window.location.hostname);

  return isCustomer ? <CustomerApp /> : <AdminApp />;
}
