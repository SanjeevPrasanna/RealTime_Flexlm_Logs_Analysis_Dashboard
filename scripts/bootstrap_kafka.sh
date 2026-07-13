#!/bin/bash
set -e

KAFKA_BROKER="${KAFKA_BROKER:-localhost}"
BOOTSTRAP_SERVER="${KAFKA_BROKER}:9092"

echo "Bootstrapping Kafka broker..."

# Enable auto-create topics
docker exec -it kafka /opt/kafka/bin/kafka-configs.sh \
  --bootstrap-server "$BOOTSTRAP_SERVER" \
  --entity-type brokers --entity-name 0 --alter \
  --add-config auto.create.topics.enable=true,num.partitions=3,default.replication.factor=1

# Pre-create parse-errors topic (always exists, never auto-deleted)
docker exec -it kafka /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server "$BOOTSTRAP_SERVER" \
  --create --if-not-exists \
  --topic flexlm.parse-errors \
  --partitions 3 \
  --replication-factor 1 \
  --config retention.ms=2592000000

echo "✓ Kafka broker bootstrapped"
echo "Topics will auto-create with 3 partitions, 1 replica, 7-day retention"
