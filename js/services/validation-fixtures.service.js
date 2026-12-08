import { RESULT_CODES, validateCredentialInStore } from "./validation.service.js";

/**
 * Isolated deterministic test fixtures (VAL-01 through VAL-11).
 * Every test constructs a fresh in-memory store clone and invokes the
 * centralized validation engine without touching real localStorage state.
 */

const BASE_NOW_MS = Date.parse("2026-12-08T12:00:00.000Z");

function createBaseFixtureStore() {
    return {
        schemaVersion: 2,
        users: [
            { id: "usr-org-1", username: "organizer", email: "org@goodevent.demo", displayName: "Demo Organizer", role: "organizer" },
            { id: "usr-holder-1", username: "holder1", email: "holder1@goodevent.demo", displayName: "Demo Holder A", role: "holder" },
            { id: "usr-holder-2", username: "holder2", email: "holder2@goodevent.demo", displayName: "Demo Holder B", role: "holder" },
            { id: "usr-staff-1", username: "staff", email: "staff@goodevent.demo", displayName: "Demo Staff", role: "staff" }
        ],
        events: [
            {
                id: "evt-fix-1",
                organizerId: "usr-org-1",
                title: "Fixture Acoustic Night",
                description: "Isolated fixture event",
                venue: "Main Hall, Jakarta",
                startsAt: "2027-01-15T19:00:00+07:00",
                banner: "./assets/images/a7x.jpg",
                capacity: 10,
                status: "published"
            }
        ],
        tickets: [
            {
                id: "tkt-fix-001",
                eventId: "evt-fix-1",
                ownerId: "usr-holder-1",
                status: "active",
                ownershipVersion: 1,
                issuedAt: "2026-12-08T10:00:00.000Z",
                claimedAt: "2026-12-08T10:05:00.000Z",
                usedAt: null
            }
        ],
        transfers: [],
        qrCredentials: [],
        scanHistory: []
    };
}

function makeFixtureCredential({
    credentialId = "cred-fix-001",
    ticketId = "tkt-fix-001",
    eventId = "evt-fix-1",
    holderId = "usr-holder-1",
    ownershipVersion = 1,
    issuedAt = new Date(BASE_NOW_MS - 5000).toISOString(),
    expiresAt = new Date(BASE_NOW_MS + 25000).toISOString(),
    nonce = "a1b2c3d4e5f60718293a4b5c6d7e8f90",
    revokedAt = null,
    revokedReason = null
} = {}) {
    return {
        id: credentialId,
        credentialId,
        ticketId,
        eventId,
        holderId,
        ownerId: holderId,
        ownershipVersion,
        issuedAt,
        expiresAt,
        nonce,
        revokedAt,
        revokedReason,
        demoToken: JSON.stringify({
            credentialId,
            ticketId,
            eventId,
            holderId,
            ownershipVersion,
            issuedAt,
            expiresAt,
            nonce
        })
    };
}

export const VALIDATION_FIXTURES = [
    {
        id: "VAL-01",
        label: "VAL-01 — Valid Ticket",
        expectedCode: RESULT_CODES.VALID,
        expectedDecision: "Admission Granted",
        run() {
            const store = createBaseFixtureStore();
            const cred = makeFixtureCredential();
            store.qrCredentials.push(cred);
            const actual = validateCredentialInStore(store, cred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-02",
        label: "VAL-02 — Expired QR",
        expectedCode: RESULT_CODES.EXPIRED,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const cred = makeFixtureCredential({
                issuedAt: new Date(BASE_NOW_MS - 35000).toISOString(),
                expiresAt: new Date(BASE_NOW_MS - 5000).toISOString()
            });
            store.qrCredentials.push(cred);
            const actual = validateCredentialInStore(store, cred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-03",
        label: "VAL-03 — Invalid Signature Simulation",
        expectedCode: RESULT_CODES.INVALID_SIGNATURE,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const cred = makeFixtureCredential();
            store.qrCredentials.push(cred);
            const actual = validateCredentialInStore(store, cred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1",
                simulateSignatureValid: false
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-04",
        label: "VAL-04 — Replay Attack",
        expectedCode: RESULT_CODES.ALREADY_USED,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const cred = makeFixtureCredential();
            store.qrCredentials.push(cred);
            const firstAttempt = validateCredentialInStore(store, cred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            const secondAttempt = validateCredentialInStore(store, cred.demoToken, {
                nowMs: BASE_NOW_MS + 1000,
                staffId: "usr-staff-1"
            });
            const passed =
                firstAttempt.code === RESULT_CODES.VALID &&
                secondAttempt.code === RESULT_CODES.ALREADY_USED;
            return {
                actual: secondAttempt,
                firstAttempt,
                expectedCode: "VALID -> ALREADY_USED",
                expectedDecision: "First: Granted, Second: Denied",
                passedOverride: passed
            };
        }
    },
    {
        id: "VAL-05",
        label: "VAL-05 — Previous Owner Credential",
        expectedCode: RESULT_CODES.REVOKED,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            store.tickets[0].ownerId = "usr-holder-2";
            store.tickets[0].ownershipVersion = 2;
            const oldCred = makeFixtureCredential({
                credentialId: "cred-old-holder1",
                holderId: "usr-holder-1",
                ownershipVersion: 1,
                revokedAt: new Date(BASE_NOW_MS - 2000).toISOString(),
                revokedReason: "transfer_accepted"
            });
            store.qrCredentials.push(oldCred);
            const actual = validateCredentialInStore(store, oldCred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-06",
        label: "VAL-06 — Pending Transfer",
        expectedCode: RESULT_CODES.TRANSFER_PENDING,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            store.tickets[0].status = "transfer_pending";
            const activeCred = makeFixtureCredential({ credentialId: "cred-pending-isolated" });
            const revokedCred = makeFixtureCredential({
                credentialId: "cred-pending-revoked",
                revokedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
                revokedReason: "transfer_started"
            });
            store.qrCredentials.push(activeCred, revokedCred);

            const isolatedActual = validateCredentialInStore(store, activeCred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            const revokedActual = validateCredentialInStore(store, revokedCred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            const passed =
                isolatedActual.code === RESULT_CODES.TRANSFER_PENDING &&
                revokedActual.code === RESULT_CODES.REVOKED;
            return {
                actual: isolatedActual,
                revokedActual,
                expectedCode: this.expectedCode,
                expectedDecision: this.expectedDecision,
                passedOverride: passed
            };
        }
    },
    {
        id: "VAL-07",
        label: "VAL-07 — Unknown Ticket",
        expectedCode: RESULT_CODES.NOT_FOUND,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const unknownCred = makeFixtureCredential({ ticketId: "tkt-nonexistent-999" });
            const actual = validateCredentialInStore(store, unknownCred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-08",
        label: "VAL-08 — Malformed QR",
        expectedCode: RESULT_CODES.MALFORMED_QR,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const actual = validateCredentialInStore(store, "{not-valid-json", {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-09",
        label: "VAL-09 — New Owner Credential",
        expectedCode: RESULT_CODES.VALID,
        expectedDecision: "Admission Granted",
        run() {
            const store = createBaseFixtureStore();
            store.tickets[0].ownerId = "usr-holder-2";
            store.tickets[0].ownershipVersion = 2;
            const newCred = makeFixtureCredential({
                credentialId: "cred-new-holder2",
                holderId: "usr-holder-2",
                ownershipVersion: 2
            });
            store.qrCredentials.push(newCred);
            const actual = validateCredentialInStore(store, newCred.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-10",
        label: "VAL-10 — Superseded Credential",
        expectedCode: RESULT_CODES.REVOKED,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const credA = makeFixtureCredential({
                credentialId: "cred-rot-a",
                nonce: "11111111111111111111111111111111",
                revokedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
                revokedReason: "superseded"
            });
            const credB = makeFixtureCredential({
                credentialId: "cred-rot-b",
                nonce: "22222222222222222222222222222222"
            });
            store.qrCredentials.push(credA, credB);
            const actual = validateCredentialInStore(store, credA.demoToken, {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    },
    {
        id: "VAL-11",
        label: "VAL-11 — Modified Prototype Payload",
        expectedCode: RESULT_CODES.INVALID_CREDENTIAL,
        expectedDecision: "Admission Denied",
        run() {
            const store = createBaseFixtureStore();
            const storedCred = makeFixtureCredential();
            store.qrCredentials.push(storedCred);

            const tamperedPayload = JSON.parse(storedCred.demoToken);
            tamperedPayload.holderId = "usr-holder-2";
            const actual = validateCredentialInStore(store, JSON.stringify(tamperedPayload), {
                nowMs: BASE_NOW_MS,
                staffId: "usr-staff-1"
            });
            return { actual, expectedCode: this.expectedCode, expectedDecision: this.expectedDecision };
        }
    }
];

export function runValidationFixture(fixtureId) {
    const fixture = VALIDATION_FIXTURES.find((f) => f.id === fixtureId);
    if (!fixture) return null;

    const outcome = fixture.run();
    const passed =
        typeof outcome.passedOverride === "boolean"
            ? outcome.passedOverride
            : outcome.actual.code === fixture.expectedCode &&
              outcome.actual.decision === fixture.expectedDecision;

    return {
        id: fixture.id,
        label: fixture.label,
        expectedCode: outcome.expectedCode,
        expectedDecision: outcome.expectedDecision,
        actual: outcome.actual,
        passed
    };
}

export function runAllValidationFixtures() {
    return VALIDATION_FIXTURES.map((fixture) => runValidationFixture(fixture.id));
}
