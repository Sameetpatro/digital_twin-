import { useEffect, useState } from "react";
import axios from "axios";
import useOrdersSocket from "../hooks/useOrdersSocket";
import { transitions } from "../utils/transitions";
import { sendOrderEvent } from "../api/orders";

export default function OrdersList() {
  const [orders, setOrders] = useState([]);

  // 1. Load existing orders on page load
  useEffect(() => {
    axios.get("http://localhost:3000/orders")
      .then(res => setOrders(res.data))
      .catch(console.error);
  }, []);

  // 2. Listen for live events
  useOrdersSocket((event) => {
    if (event.type === "ORDER_CREATED") {
      setOrders(prev => [event.payload, ...prev]);
    }

    if (
      event.type === "ORDER_ACCEPTED" ||
      event.type === "AGENT_ASSIGNED" ||
      event.type === "ORDER_DELIVERED"
    ) {
      setOrders(prev =>
        prev.map(o =>
          o.orderId === event.payload.orderId
            ? { ...o, status: event.payload.status }
            : o
        )
      );
    }
  });

  return (
    <div>
      {orders.map(order => (
        <div
          key={order.orderId}
          style={{
            border: "1px solid #444",
            padding: "16px",
            marginBottom: "12px",
            borderRadius: "8px"
          }}
        >
          <div><b>Order ID:</b> {order.orderId}</div>
          <div><b>Restaurant:</b> {order.restaurantId}</div>
          <div><b>Status:</b> {order.status}</div>
        </div>
      ))}
    </div>
  );
}

function OrderActions({ order }) {
  const validActions = transitions[order.status] || [];

  return (
    <div style={{ marginTop: "12px" }}>
      {validActions.map(action => (
        <button
          key={action}
          onClick={() => sendOrderEvent(order.orderId, action)}
          style={{
            marginRight: "8px",
            padding: "6px 12px",
            cursor: "pointer"
          }}
        >
          {action.replace("_", " ")}
        </button>
      ))}
    </div>
  );
}
