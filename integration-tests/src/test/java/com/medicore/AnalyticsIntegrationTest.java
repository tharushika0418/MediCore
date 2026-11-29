package com.medicore;

import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * End-to-end tests for the analytics API through the API Gateway.
 * <p>
 * Covers the full event path: patient-service publishes a PatientEvent to Kafka,
 * analytics-service consumes and stores it, and GET /api/analytics/summary reflects it.
 * Kafka is asynchronous, so the tests poll the summary for a few seconds.
 */
class AnalyticsIntegrationTest {

    private static String token;

    @BeforeAll
    static void setUp() {
        RestAssured.baseURI = System.getProperty("gateway.url", "http://localhost:4004");

        token = given()
                .contentType(ContentType.JSON)
                .body("""
                        { "email": "testuser@test.com", "password": "password123" }
                        """)
        .when()
                .post("/auth/login")
        .then()
                .statusCode(200)
                .extract()
                .jsonPath()
                .getString("token");
    }

    @Test
    @DisplayName("GET /api/analytics/summary without a token returns 401")
    void shouldRejectRequestWithoutToken() {
        given()
        .when()
                .get("/api/analytics/summary")
        .then()
                .statusCode(401);
    }

    @Test
    @DisplayName("GET /api/analytics/summary returns aggregates only, with no personal data")
    void shouldReturnSummaryWithoutPersonalData() {
        given()
                .header("Authorization", "Bearer " + token)
        .when()
                .get("/api/analytics/summary")
        .then()
                .statusCode(200)
                .body("$", hasKey("totalPatients"))
                .body("$", hasKey("newThisMonth"))
                .body("registrationsPerMonth", hasSize(12))
                .body("ageGroups", hasSize(5))
                .body("recentActivity[0]", not(hasKey("name")))
                .body("recentActivity[0]", not(hasKey("email")));
    }

    @Test
    @DisplayName("Creating and deleting a patient updates totalPatients (via Kafka)")
    void shouldCountCreatedAndDeletedPatients() throws InterruptedException {
        int before = totalPatients();

        String id = given()
                .header("Authorization", "Bearer " + token)
                .contentType(ContentType.JSON)
                .body("""
                        {
                          "name": "Analytics Test",
                          "email": "analytics.%s@example.com",
                          "address": "1 Analytics Street",
                          "dateOfBirth": "1990-05-12",
                          "registeredDate": "2026-01-01"
                        }
                        """.formatted(UUID.randomUUID()))
        .when()
                .post("/api/patients")
        .then()
                .statusCode(201)
                .extract()
                .path("id");

        assertEquals(before + 1, waitForTotal(before + 1), "PATIENT_CREATED was not counted");

        given().header("Authorization", "Bearer " + token)
                .when().delete("/api/patients/" + id)
                .then().statusCode(204);

        assertEquals(before, waitForTotal(before), "PATIENT_DELETED was not counted");
    }

    private int totalPatients() {
        return given()
                .header("Authorization", "Bearer " + token)
        .when()
                .get("/api/analytics/summary")
        .then()
                .statusCode(200)
                .extract()
                .path("totalPatients");
    }

    /** Polls for up to 10 seconds until totalPatients equals the expected value. */
    private int waitForTotal(int expected) throws InterruptedException {
        int total = totalPatients();
        for (int i = 0; i < 20 && total != expected; i++) {
            Thread.sleep(500);
            total = totalPatients();
        }
        return total;
    }
}
