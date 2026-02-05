import OrderCard from "./OrderCard";
import useOrders from "../hooks/useOrders";

export default function OrdersList() {
  const orders = useOrders();

  if (!orders.length) {
    return <p>No orders yet</p>;
  }

  return (
    <div>
      {orders.map(order => (
        <OrderCard key={order.orderId} order={order} />
      ))}
    </div>
  );
}
