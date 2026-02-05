import axios from "axios";
import http from "./http";

export function sendOrderEvent(orderId, eventType) {
  return axios.post(
    `http://localhost:3000/orders/${orderId}/event`,
    { eventType }
  );
}

export async function applyOrderEvent(orderId, eventType) {
  await http.post(`/orders/${orderId}/event`, {
    eventType
  });
}
