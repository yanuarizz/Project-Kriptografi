// MOCK DATA — Fictional demonstration accounts, events, and tickets for GoodEvent v2.0 prototype.
// Not real user information, production credentials, or real-world events.

export const SEED_USERS = [
    {
        id: "usr-org-1",
        username: "organizer",
        email: "org@goodevent.demo",
        displayName: "Demo Organizer",
        role: "organizer"
    },
    {
        id: "usr-holder-1",
        username: "holder1",
        email: "holder1@goodevent.demo",
        displayName: "Demo Holder A",
        role: "holder"
    },
    {
        id: "usr-holder-2",
        username: "holder2",
        email: "holder2@goodevent.demo",
        displayName: "Demo Holder B",
        role: "holder"
    },
    {
        id: "usr-staff-1",
        username: "staff",
        email: "staff@goodevent.demo",
        displayName: "Demo Staff",
        role: "staff"
    }
];

// Demo-only password lookup for frontend prototype simulation. Never use in production.
export const SEED_DEMO_PASSWORDS = {
    "org@goodevent.demo": "demo123",
    "holder1@goodevent.demo": "demo123",
    "holder2@goodevent.demo": "demo123",
    "staff@goodevent.demo": "demo123"
};

export const SEED_EVENTS = [
    {
        id: "evt-demo-01",
        organizerId: "usr-org-1",
        title: "Demo Acoustic Evening",
        description: "An intimate acoustic showcase for the GoodEvent v2.0 ticket security prototype.",
        venue: "Main Hall, Jakarta",
        startsAt: "2027-01-15T19:00:00+07:00",
        banner: "./assets/images/a7x.jpg",
        capacity: 50,
        status: "published"
    },
    {
        id: "evt-demo-02",
        organizerId: "usr-org-1",
        title: "Demo Business Founders Meetup",
        description: "Networking and lightning talks on digital identity and event admission.",
        venue: "Studio B, Jakarta",
        startsAt: "2027-01-20T18:30:00+07:00",
        banner: "./assets/images/bruno-mars.jpg",
        capacity: 30,
        status: "published"
    }
];

export const SEED_TICKETS = [
    {
        id: "tkt-demo-001",
        eventId: "evt-demo-01",
        ownerId: "usr-holder-1",
        status: "active",
        ownershipVersion: 1,
        issuedAt: "2026-12-01T10:00:00+07:00",
        claimedAt: "2026-12-01T10:05:00+07:00",
        usedAt: null
    },
    {
        id: "tkt-demo-002",
        eventId: "evt-demo-01",
        ownerId: null,
        status: "available",
        ownershipVersion: 0,
        issuedAt: "2026-12-01T10:00:00+07:00",
        claimedAt: null,
        usedAt: null
    },
    {
        id: "tkt-demo-003",
        eventId: "evt-demo-02",
        ownerId: null,
        status: "available",
        ownershipVersion: 0,
        issuedAt: "2026-12-01T10:00:00+07:00",
        claimedAt: null,
        usedAt: null
    }
];

export function createInitialStore() {
    return {
        schemaVersion: 2,
        users: structuredClone(SEED_USERS),
        events: structuredClone(SEED_EVENTS),
        tickets: structuredClone(SEED_TICKETS),
        transfers: [],
        qrCredentials: [],
        scanHistory: []
    };
}
