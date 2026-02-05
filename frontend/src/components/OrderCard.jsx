export default function OrderCard({ order }) {
  return (
    <div style={{
      border: "1px solid #444",
      padding: "12px",
      marginBottom: "10px",
      borderRadius: "6px"
    }}>
      <p><b>Order ID:</b> {order.orderId}</p>
      <p><b>Restaurant:</b> {order.restaurantId}</p>
      <p><b>Status:</b> {order.status}</p>
      <OrderActions order={order} />

    </div>
  );
}
