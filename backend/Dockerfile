# One Dockerfile for all backend services: docker build --build-arg SERVICE=Gon.UrlService -f backend/Dockerfile backend
# The build stage always runs on the CI machine's own architecture (no emulation); the output is
# framework-dependent IL, so the same files run on amd64 and arm64 (e.g. Oracle Ampere) runtime images.
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:11.0 AS build
ARG SERVICE
WORKDIR /src
COPY Gon.sln ./
COPY src/Gon.ServiceDefaults/Gon.ServiceDefaults.csproj src/Gon.ServiceDefaults/
COPY src/Gon.AuthService/Gon.AuthService.csproj src/Gon.AuthService/
COPY src/Gon.UrlService/Gon.UrlService.csproj src/Gon.UrlService/
COPY src/Gon.Gateway/Gon.Gateway.csproj src/Gon.Gateway/
RUN dotnet restore src/${SERVICE}/${SERVICE}.csproj /p:DockerBuild=true
COPY src/ src/
RUN dotnet publish src/${SERVICE}/${SERVICE}.csproj -c Release -o /app --no-restore /p:UseAppHost=false /p:DockerBuild=true

# "extra" chiseled image: non-root, no shell, but includes ICU + tzdata (needed for Asia/Ho_Chi_Minh).
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra
ARG SERVICE
ENV ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_gcServer=0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "app.dll"]
