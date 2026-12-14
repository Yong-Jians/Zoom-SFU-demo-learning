
const API_URL = "http://localhost:3000"

async function sendRequest(endpoint, data) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    })

    const result = await response.json()

    if (!response.ok) {
        throw new Error(JSON.stringify(result))
    }

    return result
}

function testParticipant(data, username) {
    console.log(`\nTesting ${username}...`)

    const checks = {
        "Meeting code": !!data.code,
        "User ID": !!data.user_id,
        "Router RTP capabilities": !!data.routerRtpCapabilities,
        "Producer transport": !!data.producerTransport?.id,
        "Consumer transport": !!data.consumerTransport?.id
    }

    for (const [name, passed] of Object.entries(checks)) {
        console.log(`${passed ? "PASS" : "FAIL"} - ${name}`)
    }

    return Object.values(checks).every(Boolean)
}

async function runTests() {
    try {
        // TEST 1: Create meeting
        console.log("========== CREATE MEETING ==========")

        const creator = await sendRequest("/api/CreateMeeting", {
            username: "TestUser1"
        })

        const creatorPassed = testParticipant(creator, "TestUser1")

        if (!creatorPassed) {
            throw new Error("Meeting creation validation failed")
        }

        console.log("\nGenerated meeting code:", creator.code)

        // TEST 2: Join meeting
        console.log("\n========== JOIN MEETING ==========")

        const participant = await sendRequest("/api/JoinMeeting", {
            username: "TestUser2",
            meeting_code: creator.code
        })

        const participantPassed = testParticipant(
            participant,
            "TestUser2"
        )

        if (!participantPassed) {
            throw new Error("Meeting joining validation failed")
        }

        // TEST 3: Compare shared Router capabilities
        console.log("\n========== ROUTER VALIDATION ==========")

        const sameCapabilities =
            JSON.stringify(creator.routerRtpCapabilities) ===
            JSON.stringify(participant.routerRtpCapabilities)

        console.log(
            sameCapabilities
                ? "PASS - Both participants received the same Router capabilities"
                : "FAIL - Router capabilities differ"
        )

        // TEST 4: Check unique transports
        const uniqueTransports =
            creator.producerTransport.id !== participant.producerTransport.id &&
            creator.consumerTransport.id !== participant.consumerTransport.id

        console.log(
            uniqueTransports
                ? "PASS - Participants have separate transports"
                : "FAIL - Transport IDs are not unique"
        )

        console.log("\n========== TEST SUMMARY ==========")
        console.log("Meeting creation:", creatorPassed ? "PASS" : "FAIL")
        console.log("Meeting joining:", participantPassed ? "PASS" : "FAIL")
        console.log("Shared Router:", sameCapabilities ? "PASS" : "FAIL")
        console.log("Separate transports:", uniqueTransports ? "PASS" : "FAIL")

        if (!sameCapabilities || !uniqueTransports) {
            throw new Error("One or more architecture checks failed")
        }

        console.log("\nALL TESTS PASSED!")

    } catch (error) {
        console.error("\nTEST FAILED:", error.message)
    }
}

runTests()
