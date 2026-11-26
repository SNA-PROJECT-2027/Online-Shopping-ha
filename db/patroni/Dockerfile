# Patroni + PostgreSQL 16 node. Build context is ./db (see docker-compose.yml).
FROM postgres:16

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/patroni \
 && /opt/patroni/bin/pip install --no-cache-dir "patroni[etcd3]" psycopg2-binary

ENV PATH="/opt/patroni/bin:${PATH}"

COPY patroni/patroni.yml        /etc/patroni.yml
COPY patroni/post_bootstrap.sh  /usr/local/bin/post_bootstrap.sh
COPY init/                      /init/
# Windows checkouts may use CRLF line endings, which break bash scripts.
RUN sed -i 's/\r$//' /etc/patroni.yml /usr/local/bin/post_bootstrap.sh /init/*.sql \
 && chmod +x /usr/local/bin/post_bootstrap.sh

USER postgres
EXPOSE 5432 8008
ENTRYPOINT ["patroni"]
CMD ["/etc/patroni.yml"]
