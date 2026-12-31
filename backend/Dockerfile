# ---- build: kompilasi dengan Maven wrapper ----
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
# Unduh dependency dulu agar layer ini ter-cache selama pom.xml tidak berubah
RUN ./mvnw -B -q dependency:go-offline
COPY src src
# -DskipTests DISENGAJA (keputusan PP-13): test tidak dijalankan di dalam docker build karena
#  - test integrasi butuh PostgreSQL (tidak tersedia di dalam docker build), dan
#  - build berjalan di VPS 2 GB (PP-02): menjalankan seluruh test di sana memperlambat deploy & berebut RAM dengan
#    aplikasi yang sedang melayani member.
# Gerbang test-nya adalah CI GitHub Actions (.github/workflows/ci.yml, job "backend") yang menjalankan SELURUH test
# pada setiap Pull Request dan push ke main. Deploy hanya commit dari main yang CI-nya hijau.
RUN ./mvnw -B -q -DskipTests package && cp target/*.jar app.jar

# ---- run: hanya JRE + jar ----
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S spring && adduser -S spring -G spring \
    && mkdir -p /app/uploads && chown spring:spring /app/uploads
USER spring
COPY --from=build /app/app.jar app.jar
EXPOSE 8080
ENV TZ=Asia/Jakarta
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
