import axios from "axios";

export function sendOrderEvent(orderId, eventType) {
  return axios.post(
    `http://localhost:3000/orders/${orderId}/event`,
    { eventType }
  );
}
