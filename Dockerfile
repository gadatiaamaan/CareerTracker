# Builds CareerTracker into one image: the React app is served by the Spring Boot server.
#   docker build -t careertracker .
#   docker compose --profile app up -d     (app + database)

# ── 1. Frontend ───────────────────────────────────────────────────────────────
FROM node:22-slim AS frontend
RUN npm install -g bun@1
WORKDIR /app/frontend
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile
COPY frontend/ ./
RUN bun run build

# ── 2. Backend (with the frontend bundled as static resources) ───────────────
FROM eclipse-temurin:21-jdk AS backend
WORKDIR /app/server
COPY server/.mvn/ .mvn/
COPY server/mvnw server/pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY server/src/ src/
COPY --from=frontend /app/frontend/dist/ src/main/resources/static/
RUN ./mvnw -B -q -DskipTests package && cp target/server-*.jar /app/app.jar

# ── 3. Runtime ────────────────────────────────────────────────────────────────
FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 careertracker
WORKDIR /app
COPY --from=backend /app/app.jar app.jar
USER careertracker
ENV PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/${PORT} && printf 'GET /api/health HTTP/1.0\\r\\n\\r\\n' >&3 && grep -q '\"UP\"' <&3"]
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
