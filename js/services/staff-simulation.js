/**
 * UI-only Staff Validation Test Case Simulation.
 * Separate from future real credential validation logic.
 * Does NOT perform cryptographic verification or mutate store state.
 */

export const STAFF_SIMULATION_CASES = [
    {
        id: "valid-ticket",
        label: "Valid Ticket",
        status: "VALID",
        tone: "success",
        icon: "✓",
        description: "Ticket credential is valid, active, and unused.",
        ticketInfo: {
            ticketId: "DEMO-TKT-1042",
            eventTitle: "Acoustic Stage (Demo)",
            holder: "Demo Holder"
        }
    },
    {
        id: "expired-qr",
        label: "Expired QR",
        status: "EXPIRED",
        tone: "warning",
        icon: "!",
        description: "QR credential has exceeded its 30-second validity period.",
        ticketInfo: {
            ticketId: "DEMO-TKT-1042",
            eventTitle: "Acoustic Stage (Demo)",
            holder: "Demo Holder"
        }
    },
    {
        id: "invalid-signature",
        label: "Invalid Signature",
        tone: "danger",
        status: "INVALID SIGNATURE",
        icon: "✕",
        description: "Cryptographic signature verification failed.",
        ticketInfo: null
    },
    {
        id: "already-used",
        label: "Already Used",
        status: "ALREADY USED",
        tone: "danger",
        icon: "✕",
        description: "This ticket has previously been redeemed.",
        ticketInfo: {
            ticketId: "DEMO-TKT-0881",
            eventTitle: "Main Hall Concert (Demo)",
            holder: "Demo Holder"
        }
    },
    {
        id: "transferred-ticket",
        label: "Transferred Ticket",
        status: "REVOKED",
        tone: "danger",
        icon: "✕",
        description: "The previous holder's credential is no longer authorized.",
        ticketInfo: {
            ticketId: "DEMO-TKT-0915",
            eventTitle: "Gallery Showcase (Demo)",
            holder: "New Holder (Demo)"
        }
    },
    {
        id: "transfer-pending",
        label: "Transfer Pending",
        status: "TRANSFER PENDING",
        tone: "warning",
        icon: "!",
        description: "Admission is blocked during a pending ownership transfer.",
        ticketInfo: {
            ticketId: "DEMO-TKT-0990",
            eventTitle: "Community Market (Demo)",
            holder: "Demo Holder"
        }
    },
    {
        id: "unknown-ticket",
        label: "Unknown Ticket",
        status: "NOT FOUND",
        tone: "danger",
        icon: "?",
        description: "Ticket identifier does not exist.",
        ticketInfo: null
    }
];

export function getSimulationCaseById(caseId) {
    return STAFF_SIMULATION_CASES.find((item) => item.id === caseId) || null;
}
