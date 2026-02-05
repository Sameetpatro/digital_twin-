const transitions = {
  CREATED: {
    ORDER_ACCEPTED: "ACCEPTED",
  },
  ACCEPTED: {
    AGENT_ASSIGNED: "AGENT_ASSIGNED",
  },
  AGENT_ASSIGNED: {
    ORDER_DELIVERED: "DELIVERED",
  },
};

export default transitions;
