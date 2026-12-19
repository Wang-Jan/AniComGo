# Runtime image for the AniComGo backend.
# Build the executable jar first (deploy/scripts/deploy.ps1 does this automatically):
#   mvn -s .mvn\local-settings.xml -DskipTests package
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

RUN addgroup -S anicomgo \
    && adduser -S -G anicomgo anicomgo \
    && mkdir -p /app/uploads \
    && chown -R anicomgo:anicomgo /app

COPY --chown=anicomgo:anicomgo target/anicomgo-backend-0.0.1-SNAPSHOT.jar /app/app.jar

USER anicomgo

EXPOSE 8080

ENV JAVA_OPTS=""

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
