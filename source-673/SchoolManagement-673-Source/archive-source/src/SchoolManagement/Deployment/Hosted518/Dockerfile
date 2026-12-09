FROM mcr.microsoft.com/dotnet/runtime-deps:10.0-noble
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/school-hosted
COPY . .
RUN python3 deploy/verify-package.py --runtime linux-x64 && chmod 755 app/SchoolManagement.SyncApi
USER app
ENTRYPOINT ["python3","deploy/container.py"]
