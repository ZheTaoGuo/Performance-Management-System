# Developing with Docker

## Prerequisites

- [Docker](https://www.docker.com/products/docker-desktop)
- [Docker Compose](https://docs.docker.com/compose/install/)

## Getting Started

1. confirm the values in the `./mysql/init.sql` file are correct - this is the file that will be used to initialize the database
2. run `docker compose up` to start the containers listed in the `docker-compose.yaml` file

## Useful Commands

- `docker compose up` - start the containers listed in the `docker-compose.yaml` file
- `docker compose down` - stop the containers listed in the `docker-compose.yaml` file (add a `-v` flag to remove volumes as well)
- `docker compose logs` - view the logs of the containers listed in the `docker-compose.yaml` file
- `docker compose exec <service> <command>` - execute a command in a running container
