import { useEffect, useState } from "react";
import api from "../api/http";

export default function useOrders() {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    // Initial load
    api.get("/orders").then(res => setOrders(res.data));

    // Live updates
    const ws = new WebSocket("ws://localhost:3000");

    ws.onmessage = () => {
      api.get("/orders").then(res => setOrders(res.data));
    };

    return () => ws.close();
  }, []);

  return orders;
}
