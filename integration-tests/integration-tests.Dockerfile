# ===================================================================
# Integration tests - test-runner image
# -------------------------------------------------------------------
# Not a long-running service: the container runs the test suite against
# the API Gateway, prints the results, and exits with Maven's exit code
# (0 = all tests passed, 1 = failures), so CI can use it directly.
#
# Run on the same Docker network as the services:
#   docker run --rm --network medicore-network \
#     -e GATEWAY_URL=http://api-gateway:4004 -e MAILPIT_URL=http://mailpit:8025 integration-tests
# ===================================================================

FROM maven:3.9-eclipse-temurin-21

WORKDIR /app

# Dependencies first (cached layer; only re-downloaded when pom.xml changes)
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Compile the tests and pre-download the Surefire/JUnit runtime.
# Surefire only fetches its JUnit provider when it actually runs tests, so run
# the suite once against an address that fails instantly and ignore the
# failures. Everything is then cached, and the container can run offline.
COPY src ./src
RUN mvn test -B -Dgateway.url=http://localhost:1 -Dmailpit.url=http://localhost:1 -Dmaven.test.failure.ignore=true -q \
 || true

# Inside the Docker network the gateway and Mailpit are reached by container name
ENV GATEWAY_URL=http://api-gateway:4004
ENV MAILPIT_URL=http://mailpit:8025

# -o: offline (everything was downloaded above). Shell form so the variables expand.
ENTRYPOINT ["sh", "-c", "mvn -o -B test -Dgateway.url=${GATEWAY_URL} -Dmailpit.url=${MAILPIT_URL}"]
