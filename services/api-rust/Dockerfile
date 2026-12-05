FROM rust:1.100.1-bookworm AS build
WORKDIR /build
COPY Cargo.toml ./
COPY Cargo.lock ./
COPY src ./src
COPY migrations ./migrations
RUN cargo build --locked --release

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --create-home app
COPY --from=build /build/target/release/lastone-api /usr/local/bin/lastone-api
USER 10001:10001
EXPOSE 8081
CMD ["/usr/local/bin/lastone-api"]
