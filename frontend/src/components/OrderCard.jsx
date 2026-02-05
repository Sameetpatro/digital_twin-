import transitions from "../utils/transitions";

export default function OrderCard({ order }) {
  const { orderId, restaurantId, status } = order;

  const actions = transitions[status]
    ? Object.keys(transitions[status])
    : [];

  return (
    <div style={{ border: "1px solid #444", padding: "16px", marginBottom: "12px" }}>
      <p><b>Order ID:</b> {orderId}</p>
      <p><b>Restaurant:</b> {restaurantId}</p>
      <p><b>Status:</b> {status}</p>

      <div>
        {actions.map(action => (
          <button
            key={action}
            style={{ marginRight: "8px" }}
            onClick={() => console.log("Trigger:", action)}
          >
            {action}
          </button>
        ))}
      </div>
    </div>
  );
}
