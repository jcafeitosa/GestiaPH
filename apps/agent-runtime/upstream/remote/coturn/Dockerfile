FROM coturn/coturn:4.17.2-r0
COPY remote/coturn/turnserver.conf /etc/coturn/gestiaph.conf
COPY remote/coturn/entrypoint.sh /usr/local/bin/gestiaph-coturn
ENTRYPOINT ["/usr/local/bin/gestiaph-coturn"]
