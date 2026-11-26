FROM alpine:3.20
RUN apk add --no-cache pgbouncer \
 && adduser -D -H pgb
COPY pgbouncer.ini /etc/pgbouncer/pgbouncer.ini
COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /etc/pgbouncer/pgbouncer.ini && chmod +x /entrypoint.sh
USER pgb
EXPOSE 6432
ENTRYPOINT ["/entrypoint.sh"]
